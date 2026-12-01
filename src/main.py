"""Punto de entrada principal y orquestador del prototipo Job Hunter Bot."""

import csv
import json
import logging
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

# Asegurar que la raíz del proyecto esté en el PYTHONPATH
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.models.job import JobOffer
from src.scrapers.ats.greenhouse import GreenhouseScraper
from src.scrapers.ats.hiringroom import HiringRoomScraper
from src.scrapers.ats.lever import LeverScraper
from src.scrapers.ats.teamtailor import TeamtailorScraper
from src.scrapers.ats.workday import WorkdayScraper
from src.scrapers.bumeran import BumeranScraper
from src.scrapers.computrabajo import ComputrabajoScraper
from src.scrapers.indeed import IndeedScraper
from src.scrapers.linkedin import LinkedInScraper
from src.scrapers.zonajobs import ZonaJobsScraper
from src.utils.database import JobDatabase
from src.utils.deduplicator import JobDeduplicator
from src.utils.keyword_filter import KeywordFilter
from src.utils.location_filter import is_allowed_location
from src.utils.time_filter import is_within_time_window

# Configuración de logging estructurado
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S"
)
logger = logging.getLogger("JobHunterBot")

PORTAL_MAX_AGE_MINUTES = 24 * 60       # 24 horas para portales generales
ATS_MAX_AGE_MINUTES = 14 * 24 * 60     # 14 días para motores ATS corporativos


def load_config_urls(config_path: Path) -> List[dict]:
    """Carga y retorna las URLs habilitadas de todos los portales configurados.

    Args:
        config_path: Ruta al archivo urls.json.

    Returns:
        Lista de diccionarios con la configuración de cada búsqueda y su portal asociado.
    """
    if not config_path.exists():
        logger.error("No se encontró el archivo de configuración en: %s", config_path)
        return []

    try:
        with open(config_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        targets: List[dict] = []
        for portal_name, urls in data.items():
            if not isinstance(urls, list):
                continue
            for item in urls:
                if item.get("enabled", False):
                    item_copy = dict(item)
                    item_copy["portal"] = portal_name
                    targets.append(item_copy)

        return targets
    except Exception as e:
        logger.error("Error al leer %s: %s", config_path, str(e))
        return []


def load_ats_companies(config_path: Path) -> List[dict]:
    """Carga y retorna las empresas corporativas habilitadas desde config/companies.json.

    Args:
        config_path: Ruta al archivo companies.json.

    Returns:
        Lista de diccionarios con nombre, rubro, URL y motor ATS asociado.
    """
    if not config_path.exists():
        logger.info("No se encontró configuración de ATS en %s. Se omiten empresas directas.", config_path)
        return []

    try:
        with open(config_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        targets: List[dict] = []
        for ats_engine, companies in data.items():
            if not isinstance(companies, list):
                continue
            for item in companies:
                if item.get("enabled", False):
                    targets.append({
                        "category": f"{item.get('name', 'Empresa')} ({item.get('sector', 'Corporativo')})",
                        "company_name": item.get("name"),
                        "url": item.get("url", ""),
                        "type": "general",
                        "portal": ats_engine,
                        "is_ats": True,
                    })
        return targets
    except Exception as e:
        logger.error("Error al leer %s: %s", config_path, str(e))
        return []


def save_offers_to_csv(offers: List[JobOffer], output_path: Path) -> None:
    """Exporta las ofertas filtradas a un archivo CSV.

    Args:
        offers: Lista de ofertas laborales que superaron los filtros.
        output_path: Ruta del archivo CSV destino.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = ["title", "company", "location", "published_time_text", "url", "job_id", "portal", "extracted_at"]

    file_exists = output_path.exists() and output_path.stat().st_size > 0

    try:
        with open(output_path, "a", newline="", encoding="utf-8") as csvfile:
            writer = csv.DictWriter(csvfile, fieldnames=fieldnames, extrasaction="ignore")
            if not file_exists:
                writer.writeheader()
            for offer in offers:
                writer.writerow(offer.to_dict())
        logger.info("Se guardaron exitosamente %d ofertas en %s", len(offers), output_path)
    except Exception as e:
        logger.error("Error al guardar el CSV en %s: %s", output_path, str(e))


def main(headless: bool = True, ats_only: bool = False) -> None:
    """Función principal de ejecución.
    
    Args:
        headless: Si es True, ejecuta los navegadores en segundo plano sin ventana gráfica.
        ats_only: Si es True, escanea únicamente motores ATS corporativos (config/companies.json).
    """
    logger.info(
        "=== Iniciando ciclo de búsqueda de ofertas laborales (Headless: %s | Solo ATS: %s) ===",
        headless,
        ats_only,
    )

    project_root = Path(__file__).resolve().parent.parent
    config_file = project_root / "config" / "urls.json"
    companies_file = project_root / "config" / "companies.json"
    profile_file = project_root / "config" / "profile.json"
    output_csv = project_root / "data" / "ofertas_filtradas.csv"
    history_file = project_root / "data" / "history_24h.json"

    # Priorizar motores ATS corporativos primero y sumar portales generales si ats_only=False
    ats_targets = load_ats_companies(companies_file)
    portal_targets = [] if ats_only else load_config_urls(config_file)
    search_targets = ats_targets + portal_targets

    if not search_targets:
        logger.warning("No hay URLs ni empresas ATS configuradas o habilitadas para procesar.")
        return

    logger.info(
        "Se procesarán %d objetivos (%d empresas ATS + %d búsquedas en portales).",
        len(search_targets),
        len(ats_targets),
        len(portal_targets),
    )

    # Inicializamos el deduplicador (caché de 14 días + huella digital), filtro de palabras clave y cliente de BD
    deduplicator = JobDeduplicator(history_file=history_file, max_age_hours=24 * 14)
    keyword_filter = KeywordFilter(config_path=profile_file)
    db = JobDatabase()

    # Inicializamos los scrapers disponibles para motores ATS y portales generales
    scrapers: Dict[str, Any] = {
        "hiringroom": HiringRoomScraper(headless=headless),
        "greenhouse": GreenhouseScraper(headless=headless),
        "lever": LeverScraper(headless=headless),
        "workday": WorkdayScraper(headless=headless),
        "teamtailor": TeamtailorScraper(headless=headless),
        "computrabajo": ComputrabajoScraper(headless=headless),
        "bumeran": BumeranScraper(headless=headless),
        "indeed": IndeedScraper(headless=headless),
        "zonajobs": ZonaJobsScraper(headless=headless),
        "linkedin": LinkedInScraper(headless=headless)
    }

    # Agrupar búsquedas por portal para reutilizar el navegador (1 instancia por portal)
    targets_by_portal: Dict[str, List[dict]] = {}
    for target in search_targets:
        portal_name = target.get("portal", "computrabajo")
        targets_by_portal.setdefault(portal_name, []).append(target)

    total_new_offers = 0

    for portal, portal_targets in targets_by_portal.items():
        scraper = scrapers.get(portal)
        if not scraper:
            logger.warning("No hay scraper registrado para el portal '%s'. Omitiendo.", portal)
            continue

        portal_new_offers: List[JobOffer] = []
        logger.info("=== Abriendo sesión optimizada para [%s] (%d búsquedas) ===", portal.upper(), len(portal_targets))

        # Reutiliza el mismo navegador Chromium para todas las URLs de este portal
        with scraper:
            for target in portal_targets:
                category = target.get("category", "General")
                url = target.get("url", "")
                is_general = target.get("type") == "general"

                logger.info("--> Escaneando [%s]: '%s' (tipo: %s)", portal.upper(), category, "General" if is_general else "Específica")
                if target.get("is_ats"):
                    extracted_offers = scraper.extract(url, company_name=target.get("company_name"))
                else:
                    extracted_offers = scraper.extract(url)

                # 1. Filtro geográfico estricto (CABA, San Martín, Tres de Febrero, Zona Norte, Remoto)
                valid_loc_offers = [o for o in extracted_offers if is_allowed_location(o.location)]

                # 2. Filtro temporal diferenciado (24h para portales generales, 14 días para ATS corporativos)
                is_ats = bool(target.get("is_ats"))
                max_minutes = ATS_MAX_AGE_MINUTES if is_ats else PORTAL_MAX_AGE_MINUTES
                window_label = "14d" if is_ats else "24h"
                fresh_offers = [o for o in valid_loc_offers if is_within_time_window(o.published_time_text, max_minutes=max_minutes)]

                # 3. Filtro semántico de palabras clave (inclusión de perfiles y exclusión de términos no deseados)
                relevant_offers: List[JobOffer] = []
                for o in fresh_offers:
                    is_rel, reason = keyword_filter.is_relevant(o.title, o.description, is_general_search=is_general)
                    if is_rel:
                        relevant_offers.append(o)
                    else:
                        logger.info("  [DESCARTADA] %s -> %s", o.title, reason)

                # 4. Filtro de duplicados (evita las ya vistas en los últimos 14 días)
                new_offers = deduplicator.filter_new_offers(relevant_offers)

                logger.info(
                    "[%s] %d encontradas | %d en zona | %d < %s | %d relevantes | %d nuevas a guardar",
                    category, len(extracted_offers), len(valid_loc_offers), len(fresh_offers), window_label, len(relevant_offers), len(new_offers)
                )

                for offer in new_offers:
                    logger.info("  [ACEPTADA] %s | %s | %s | %s", offer.title, offer.company, offer.location, offer.published_time_text)
                    logger.info("    Link directo: %s", offer.url)

                portal_new_offers.extend(new_offers)

        # Guardado progresivo apenas termina cada portal (sin esperar al resto)
        if portal_new_offers:
            total_new_offers += len(portal_new_offers)
            save_offers_to_csv(portal_new_offers, output_csv)
            if db.is_connected():
                synced = db.save_jobs(portal_new_offers)
                logger.info("[%s] Sincronizadas %d ofertas nuevas en Supabase.", portal.upper(), synced)

    if total_new_offers > 0:
        logger.info("Total de ofertas nuevas guardadas en este ciclo: %d", total_new_offers)
    else:
        logger.info("No se encontraron ofertas nuevas dentro de la ventana de 24 horas en esta corrida.")

    # Registrar marca de tiempo de la última ejecución en Supabase (para contador en la web)
    if db.is_connected():
        db.update_heartbeat(total_new_offers)

    logger.info("=== Ciclo de búsqueda finalizado exitosamente ===")


if __name__ == "__main__":
    import time
    is_loop = "--loop" in sys.argv or "-l" in sys.argv
    is_visible = "--visible" in sys.argv or "--headed" in sys.argv
    ats_only = "--ats-only" in sys.argv
    run_headless = not is_visible
    interval_seconds = 10800  # 3 horas (180 minutos)

    if is_loop:
        logger.info(
            "Modo continuo (--loop) activado: se ejecutará cada %d horas (Headless: %s | Solo ATS: %s).",
            interval_seconds // 3600,
            run_headless,
            ats_only,
        )
        try:
            while True:
                main(headless=run_headless, ats_only=ats_only)
                logger.info("--> Próxima búsqueda en %d horas. Presiona Ctrl+C para detener.", interval_seconds // 3600)
                time.sleep(interval_seconds)
        except KeyboardInterrupt:
            logger.info("Ejecución continua detenida por el usuario.")
    else:
        main(headless=run_headless, ats_only=ats_only)
