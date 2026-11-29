"""Conector ATS oficial para Greenhouse (API pública JSON boards-api.greenhouse.io)."""

from datetime import datetime, timezone
import json
import logging
import time
import urllib.error
import urllib.request
from typing import List, Optional

from src.models.job import JobOffer
from src.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)

# Regiones válidas para candidatos en Argentina (descarta 'Remote - US', 'EMEA', etc.)
AR_LATAM_TERMS = (
    "argentina",
    "buenos aires",
    "caba",
    "latam",
    "latin america",
    "south america",
    "americas",
    "worldwide",
    "anywhere",
    "global",
)
EXCLUDED_REMOTE_REGIONS = (
    "us only",
    "usa",
    "united states",
    "u.s.",
    "emea",
    "europe",
    "apac",
    "uk",
    "canada",
    "germany",
    "france",
    "spain",
    "india",
    "japan",
    "australia",
    "brazil only",
    "mexico only",
)


def _format_relative_time(dt_utc: Optional[datetime]) -> str:
    """Convierte un datetime UTC a texto relativo en español compatible con time_filter.py."""
    if dt_utc is None:
        return "Desconocido"
    diff_sec = max(0, int((datetime.now(timezone.utc) - dt_utc).total_seconds()))
    diff_min = diff_sec // 60
    if diff_min < 5:
        return "Recién publicado"
    if diff_min < 60:
        return f"Hace {diff_min} minutos"
    diff_hrs = diff_min // 60
    if diff_hrs < 24:
        return f"Hace {diff_hrs} hora" if diff_hrs == 1 else f"Hace {diff_hrs} horas"
    diff_days = diff_hrs // 24
    return f"Hace {diff_days} día" if diff_days == 1 else f"Hace {diff_days} días"


def _normalize_ar_location(raw_location: str) -> Optional[str]:
    """Filtra y normaliza ubicaciones de Greenhouse relevantes para Argentina / Remoto LATAM."""
    if not raw_location:
        return None
    low = raw_location.lower()
    if any(excl in low for excl in EXCLUDED_REMOTE_REGIONS) and "argentina" not in low and "buenos aires" not in low:
        return None
    if any(term in low for term in AR_LATAM_TERMS):
        if "remote" in low and "remoto" not in low:
            return f"{raw_location} (Remoto)"
        return raw_location
    return None


class GreenhouseScraper(BaseScraper):
    """Extrae vacantes estructuradas desde la API pública JSON de Greenhouse."""

    def __init__(self, headless: bool = True, request_delay_seconds: float = 1.0) -> None:
        """Inicializa el conector HTTP ligero para Greenhouse (sin navegador Chromium)."""
        super().__init__(headless=headless, block_assets=True, request_delay_seconds=request_delay_seconds)

    def start(self) -> None:
        """No requiere iniciar Chromium."""
        return

    def close(self) -> None:
        """No requiere cerrar Chromium."""
        return

    def extract(self, url: str, company_name: Optional[str] = None) -> List[JobOffer]:
        """Extrae vacantes desde https://boards-api.greenhouse.io/v1/boards/{token}/jobs.

        Args:
            url: Endpoint JSON público de Greenhouse.
            company_name: Nombre legible de la empresa.

        Returns:
            Lista de JobOffer filtradas para Argentina / Remoto LATAM.
        """
        offers: List[JobOffer] = []
        company = company_name or "Empresa Greenhouse"
        self.logger.info("Iniciando extracción ATS [Greenhouse]: %s (%s)", company, url)

        elapsed = time.time() - self._last_request_ts
        if self._last_request_ts > 0 and elapsed < self.request_delay_seconds:
            time.sleep(self.request_delay_seconds - elapsed)

        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": self.DEFAULT_USER_AGENT,
                    "Accept": "application/json",
                },
            )
            self._last_request_ts = time.time()
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))

            for item in data.get("jobs", []):
                try:
                    raw_loc = (item.get("location") or {}).get("name", "")
                    clean_loc = _normalize_ar_location(raw_loc)
                    if not clean_loc:
                        continue

                    job_id = str(item.get("id", "")).strip()
                    title = (item.get("title") or "").strip()
                    abs_url = (item.get("absolute_url") or "").strip()
                    if not job_id or not title or not abs_url:
                        continue

                    updated_str = item.get("updated_at") or item.get("first_published")
                    dt_utc: Optional[datetime] = None
                    if updated_str:
                        try:
                            dt_utc = datetime.fromisoformat(updated_str.replace("Z", "+00:00")).astimezone(timezone.utc)
                        except Exception:
                            dt_utc = None

                    published_time = _format_relative_time(dt_utc)
                    description = f"Empresa directa: {company} | Ubicación: {clean_loc} | Postulación oficial en Greenhouse."

                    offers.append(
                        JobOffer(
                            title=title,
                            company=company,
                            location=clean_loc,
                            published_time_text=published_time,
                            url=abs_url,
                            job_id=job_id,
                            description=description,
                            portal="greenhouse",
                        )
                    )
                except Exception as e:
                    self.logger.warning("Error parseando vacante Greenhouse (%s): %s", company, str(e))
                    continue

            self.logger.info("Greenhouse [%s]: %d vacantes AR/LATAM extraídas.", company, len(offers))

        except urllib.error.HTTPError as e:
            self.logger.warning("Error HTTP %d en Greenhouse (%s): %s", e.code, url, str(e))
        except Exception as e:
            self.logger.error("Error durante extracción Greenhouse (%s): %s", url, str(e))

        return offers
