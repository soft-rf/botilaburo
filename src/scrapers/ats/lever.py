"""Conector ATS oficial para Lever (API pública JSON api.lever.co)."""

from datetime import datetime, timezone
import json
import logging
import time
import urllib.error
import urllib.request
from typing import List, Optional

from src.models.job import JobOffer
from src.scrapers.ats.greenhouse import _format_relative_time, _normalize_ar_location
from src.scrapers.base import BaseScraper

logger = logging.getLogger(__name__)


class LeverScraper(BaseScraper):
    """Extrae vacantes estructuradas desde la API pública JSON de Lever."""

    def __init__(self, headless: bool = True, request_delay_seconds: float = 1.0) -> None:
        """Inicializa el conector HTTP ligero para Lever (sin navegador Chromium)."""
        super().__init__(headless=headless, block_assets=True, request_delay_seconds=request_delay_seconds)

    def start(self) -> None:
        """No requiere iniciar Chromium."""
        return

    def close(self) -> None:
        """No requiere cerrar Chromium."""
        return

    def extract(self, url: str, company_name: Optional[str] = None) -> List[JobOffer]:
        """Extrae vacantes desde https://api.lever.co/v0/postings/{slug}?mode=json.

        Args:
            url: Endpoint JSON público de Lever.
            company_name: Nombre legible de la empresa.

        Returns:
            Lista de JobOffer filtradas para Argentina / Remoto LATAM.
        """
        offers: List[JobOffer] = []
        company = company_name or "Empresa Lever"
        self.logger.info("Iniciando extracción ATS [Lever]: %s (%s)", company, url)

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
                postings = json.loads(resp.read().decode("utf-8", errors="ignore"))

            if not isinstance(postings, list):
                return []

            for item in postings:
                try:
                    categories = item.get("categories") or {}
                    raw_loc = categories.get("location") or ""
                    workplace = item.get("workplaceType") or ""
                    combined_loc = f"{raw_loc} ({workplace})".strip() if workplace and workplace.lower() not in raw_loc.lower() else raw_loc

                    clean_loc = _normalize_ar_location(combined_loc)
                    if not clean_loc:
                        continue

                    job_id = str(item.get("id", "")).strip()
                    title = (item.get("text") or "").strip()
                    hosted_url = (item.get("hostedUrl") or "").strip()
                    if not job_id or not title or not hosted_url:
                        continue

                    created_ms = item.get("createdAt")
                    dt_utc: Optional[datetime] = None
                    if created_ms:
                        try:
                            dt_utc = datetime.fromtimestamp(float(created_ms) / 1000.0, tz=timezone.utc)
                        except Exception:
                            dt_utc = None

                    published_time = _format_relative_time(dt_utc)
                    team = categories.get("team") or categories.get("department") or ""
                    commitment = categories.get("commitment") or ""
                    desc_parts = [f"Empresa directa: {company}"]
                    if team:
                        desc_parts.append(f"Área: {team}")
                    if commitment:
                        desc_parts.append(f"Jornada: {commitment}")
                    if workplace:
                        desc_parts.append(f"Modalidad: {workplace}")
                    description = " | ".join(desc_parts)

                    offers.append(
                        JobOffer(
                            title=title,
                            company=company,
                            location=clean_loc,
                            published_time_text=published_time,
                            url=hosted_url,
                            job_id=job_id,
                            description=description,
                            portal="lever",
                        )
                    )
                except Exception as e:
                    self.logger.warning("Error parseando vacante Lever (%s): %s", company, str(e))
                    continue

            self.logger.info("Lever [%s]: %d vacantes AR/LATAM extraídas.", company, len(offers))

        except urllib.error.HTTPError as e:
            self.logger.warning("Error HTTP %d en Lever (%s): %s", e.code, url, str(e))
        except Exception as e:
            self.logger.error("Error durante extracción Lever (%s): %s", url, str(e))

        return offers
