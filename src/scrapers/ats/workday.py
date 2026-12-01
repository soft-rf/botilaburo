"""Conector ATS oficial para Workday (API pública POST JSON myworkdayjobs.com)."""

import json
import logging
import re
import time
import urllib.error
import urllib.request
from typing import List, Optional
from urllib.parse import urlparse

from src.models.job import JobOffer
from src.scrapers.ats.greenhouse import _normalize_ar_location
from src.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)


def _translate_workday_posted_on(posted_on: str) -> str:
    """Convierte el texto de antigüedad de Workday ('Posted Today', 'Posted 4 Days Ago') al formato local."""
    if not posted_on:
        return "Desconocido"
    low = posted_on.strip().lower()
    if "today" in low or "hoy" in low:
        return "Hoy"
    if "yesterday" in low or "ayer" in low:
        return "Ayer"
    match_days = re.search(r"(\d+)\+?\s*day", low)
    if match_days:
        days = int(match_days.group(1))
        return f"Hace {days} día" if days == 1 else f"Hace {days} días"
    return posted_on


class WorkdayScraper(BaseScraper):
    """Extrae vacantes estructuradas desde la API JSON pública de Workday."""

    def __init__(self, headless: bool = True, request_delay_seconds: float = 2.5) -> None:
        """Inicializa el conector HTTP ligero para Workday (sin navegador Chromium)."""
        super().__init__(headless=headless, block_assets=True, request_delay_seconds=request_delay_seconds)

    def start(self) -> None:
        """No requiere iniciar Chromium."""
        return

    def close(self) -> None:
        """No requiere cerrar Chromium."""
        return

    def extract(self, url: str, company_name: Optional[str] = None) -> List[JobOffer]:
        """Extrae vacantes en Argentina desde el endpoint POST /wday/cxs/{tenant}/{site}/jobs.

        Args:
            url: Endpoint POST JSON de Workday.
            company_name: Nombre legible de la empresa.

        Returns:
            Lista de JobOffer normalizadas con enlace oficial de la empresa.
        """
        offers: List[JobOffer] = []
        company = company_name or "Empresa Workday"
        self.logger.info("Iniciando extracción ATS [Workday]: %s (%s)", company, url)

        elapsed = time.time() - self._last_request_ts
        if self._last_request_ts > 0 and elapsed < self.request_delay_seconds:
            time.sleep(self.request_delay_seconds - elapsed)

        try:
            parsed = urlparse(url)
            # /wday/cxs/{tenant}/{site}/jobs -> extraer {site} para construir URL pública
            parts = [p for p in parsed.path.split("/") if p]
            site_segment = parts[3] if len(parts) >= 5 else "External"
            public_base = f"{parsed.scheme}://{parsed.netloc}/{site_segment}"

            payload = json.dumps({
                "appliedFacets": {},
                "limit": 20,
                "offset": 0,
                "searchText": "Argentina",
            }).encode("utf-8")

            req = urllib.request.Request(
                url,
                data=payload,
                headers={
                    "User-Agent": self.DEFAULT_USER_AGENT,
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                method="POST",
            )
            self._last_request_ts = time.time()
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))

            for item in data.get("jobPostings", []):
                try:
                    title = (item.get("title") or "").strip()
                    ext_path = (item.get("externalPath") or "").strip()
                    if not title or not ext_path:
                        continue

                    raw_loc = (item.get("locationsText") or "Argentina").strip()
                    clean_loc = _normalize_ar_location(raw_loc) or raw_loc

                    bullets = item.get("bulletFields") or []
                    job_id = str(bullets[0]).strip() if bullets else ext_path.split("_")[-1]
                    published_time = _translate_workday_posted_on(item.get("postedOn", ""))
                    time_type = item.get("timeType") or ""

                    full_url = f"{public_base}{ext_path}"
                    desc_parts = [f"Empresa directa: {company}", f"Ubicación: {clean_loc}"]
                    if time_type:
                        desc_parts.append(f"Jornada: {time_type}")
                    description = " | ".join(desc_parts)

                    offers.append(
                        JobOffer(
                            title=title,
                            company=company,
                            location=clean_loc,
                            published_time_text=published_time,
                            url=full_url,
                            job_id=job_id,
                            description=description,
                            portal="workday",
                        )
                    )
                except Exception as e:
                    self.logger.warning("Error parseando vacante Workday (%s): %s", company, str(e))
                    continue

            self.logger.info("Workday [%s]: %d vacantes AR extraídas.", company, len(offers))

        except urllib.error.HTTPError as e:
            self.logger.warning("Error HTTP %d en Workday (%s): %s", e.code, url, str(e))
        except Exception as e:
            self.logger.error("Error durante extracción Workday (%s): %s", url, str(e))

        return offers
