"""Conector ATS ligero para HiringRoom (motor corporativo líder en Argentina)."""

import logging
import re
import time
import urllib.error
import urllib.request
from typing import List, Optional
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup

from src.models.job import JobOffer
from src.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)


class HiringRoomScraper(BaseScraper):
    """Extrae vacantes directas desde cualquier portal corporativo alojado en HiringRoom."""

    def __init__(self, headless: bool = True, request_delay_seconds: float = 1.5) -> None:
        """Inicializa el conector HTTP ligero para HiringRoom (sin navegador Chromium).

        Args:
            headless: Parámetro mantenido por compatibilidad con BaseScraper.
            request_delay_seconds: Pausa cortés entre consultas a distintas empresas.
        """
        super().__init__(headless=headless, block_assets=True, request_delay_seconds=request_delay_seconds)

    def start(self) -> None:
        """No requiere iniciar Chromium; mantiene compatibilidad con el context manager."""
        return

    def close(self) -> None:
        """No requiere cerrar Chromium; mantiene compatibilidad con el context manager."""
        return

    def extract(self, url: str, company_name: Optional[str] = None) -> List[JobOffer]:
        """Extrae todas las vacantes activas de un portal corporativo de HiringRoom.

        Args:
            url: URL del listado de vacantes (ej: https://elea.hiringroom.com/jobs).
            company_name: Nombre legible de la empresa (si se omite, se infiere del HTML).

        Returns:
            Lista de objetos JobOffer normalizados con link directo a la empresa.
        """
        offers: List[JobOffer] = []
        self.logger.info("Iniciando extracción ATS [HiringRoom]: %s (%s)", company_name or "Empresa", url)

        elapsed = time.time() - self._last_request_ts
        if self._last_request_ts > 0 and elapsed < self.request_delay_seconds:
            time.sleep(self.request_delay_seconds - elapsed)

        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": self.DEFAULT_USER_AGENT,
                    "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                },
            )
            self._last_request_ts = time.time()
            with urllib.request.urlopen(req, timeout=15) as resp:
                html = resp.read().decode("utf-8", errors="ignore")

            offers = self._parse_html(html, base_url=url, company_name=company_name)
            self.logger.info("HiringRoom [%s]: %d vacantes extraídas.", company_name or url, len(offers))

        except urllib.error.HTTPError as e:
            self.logger.warning("Error HTTP %d en HiringRoom (%s): %s", e.code, url, str(e))
        except Exception as e:
            self.logger.error("Error durante extracción HiringRoom (%s): %s", url, str(e))

        return offers

    def _parse_html(self, html: str, base_url: str, company_name: Optional[str] = None) -> List[JobOffer]:
        """Parsea el HTML estandarizado de tarjetas de HiringRoom.

        Args:
            html: Código HTML del portal de empleos de la empresa.
            base_url: URL base del subdominio de la empresa.
            company_name: Nombre de la empresa a asignar en JobOffer.company.

        Returns:
            Lista de JobOffer normalizadas.
        """
        soup = BeautifulSoup(html, "html.parser")
        job_offers: List[JobOffer] = []
        seen_ids = set()

        parsed_base = urlparse(base_url)
        origin = f"{parsed_base.scheme}://{parsed_base.netloc}"

        # Determinar nombre de empresa si no se pasó explícitamente
        resolved_company = company_name
        if not resolved_company:
            title_tag = soup.title.string.strip() if soup.title and soup.title.string else ""
            match_co = re.search(r"en\s+(.+?)!?$", title_tag, re.IGNORECASE)
            resolved_company = match_co.group(1).strip() if match_co else parsed_base.netloc.split(".")[0].capitalize()

        # Enlaces a vacantes reales (excluyendo 'Subir CV a base general' que termina en candidates/new)
        links = soup.find_all(
            "a",
            href=lambda h: h and "get_vacancy" in h and "candidates/new" not in h,
        )

        for a in links:
            try:
                href = a.get("href", "").strip()
                id_match = re.search(r"get_vacancy/([a-fA-F0-9]+)", href)
                if not id_match:
                    continue

                job_id = id_match.group(1)
                if job_id in seen_ids:
                    continue
                seen_ids.add(job_id)

                full_url = urljoin(origin, href)

                # 1. Título
                title_el = a.select_one("h4.name__vacancy") or a.find(["h4", "h3", "h2"])
                if not title_el:
                    continue
                title = title_el.get_text(" ", strip=True)

                # 2. Ubicación (junto al icono hr-Location-pin)
                location = "Argentina"
                loc_icon = a.select_one("i.hr-Location-pin")
                if loc_icon and loc_icon.parent:
                    loc_text = loc_icon.parent.get_text(" ", strip=True)
                    if loc_text:
                        location = loc_text

                # 3. Área / Rubro (junto al icono hr-Work-area)
                area = ""
                area_icon = a.select_one("i.hr-Work-area")
                if area_icon and area_icon.parent:
                    area = area_icon.parent.get_text(" ", strip=True)

                # 4. Tags (Jornada, Modalidad, Seniority)
                tags = [t.get_text(" ", strip=True) for t in a.select("span.tag-vacancy") if t.get_text(strip=True)]
                # Evitar duplicados por bloques responsive ocultos
                unique_tags = list(dict.fromkeys(tags))

                # 5. Tiempo de publicación (limpiando etiqueta 'Nuevo')
                published_time = "Recién publicado"
                time_el = a.select_one("p.vacancy-time")
                if time_el:
                    raw_time = time_el.get_text(" ", strip=True)
                    clean_time = re.sub(r"^nuevo\s*", "", raw_time, flags=re.IGNORECASE).strip()
                    if clean_time:
                        published_time = clean_time

                # 6. Resumen estructurado para vista previa y filtro semántico
                desc_parts = [f"Empresa directa: {resolved_company}"]
                if area:
                    desc_parts.append(f"Área: {area}")
                if unique_tags:
                    desc_parts.append(f"Detalles: {' • '.join(unique_tags)}")
                description = " | ".join(desc_parts)

                offer = JobOffer(
                    title=title,
                    company=resolved_company,
                    location=location,
                    published_time_text=published_time,
                    url=full_url,
                    job_id=job_id,
                    description=description,
                    portal="hiringroom",
                )
                job_offers.append(offer)

            except Exception as e:
                self.logger.warning("Error al parsear vacante de HiringRoom (%s): %s", resolved_company, str(e))
                continue

        return job_offers
