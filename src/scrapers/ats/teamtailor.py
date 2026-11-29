"""Conector ATS ligero para Teamtailor (*.teamtailor.com/jobs)."""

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


class TeamtailorScraper(BaseScraper):
    """Extrae vacantes directas desde portales corporativos alojados en Teamtailor."""

    def __init__(self, headless: bool = True, request_delay_seconds: float = 1.5) -> None:
        """Inicializa el conector HTTP ligero para Teamtailor (sin navegador Chromium)."""
        super().__init__(headless=headless, block_assets=True, request_delay_seconds=request_delay_seconds)

    def start(self) -> None:
        """No requiere iniciar Chromium."""
        return

    def close(self) -> None:
        """No requiere cerrar Chromium."""
        return

    def extract(self, url: str, company_name: Optional[str] = None) -> List[JobOffer]:
        """Extrae vacantes activas desde un portal Teamtailor (/jobs).

        Args:
            url: URL del listado de vacantes en Teamtailor.
            company_name: Nombre legible de la empresa.

        Returns:
            Lista de objetos JobOffer normalizados.
        """
        offers: List[JobOffer] = []
        company = company_name or "Empresa Teamtailor"
        self.logger.info("Iniciando extracción ATS [Teamtailor]: %s (%s)", company, url)

        elapsed = time.time() - self._last_request_ts
        if self._last_request_ts > 0 and elapsed < self.request_delay_seconds:
            time.sleep(self.request_delay_seconds - elapsed)

        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": self.DEFAULT_USER_AGENT,
                    "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
                },
            )
            self._last_request_ts = time.time()
            with urllib.request.urlopen(req, timeout=15) as resp:
                html = resp.read().decode("utf-8", errors="ignore")

            offers = self._parse_html(html, base_url=url, company_name=company)
            self.logger.info("Teamtailor [%s]: %d vacantes extraídas.", company, len(offers))

        except urllib.error.HTTPError as e:
            self.logger.warning("Error HTTP %d en Teamtailor (%s): %s", e.code, url, str(e))
        except Exception as e:
            self.logger.error("Error durante extracción Teamtailor (%s): %s", url, str(e))

        return offers

    def _parse_html(self, html: str, base_url: str, company_name: str) -> List[JobOffer]:
        """Parsea los enlaces y metadatos de vacantes de Teamtailor."""
        soup = BeautifulSoup(html, "html.parser")
        job_offers: List[JobOffer] = []
        seen_ids = set()

        parsed = urlparse(base_url)
        origin = f"{parsed.scheme}://{parsed.netloc}"

        for a in soup.find_all("a", href=lambda h: h and "/jobs/" in h):
            try:
                href = a.get("href", "").strip()
                id_match = re.search(r"/jobs/(\d+)", href)
                if not id_match:
                    continue

                job_id = id_match.group(1)
                if job_id in seen_ids:
                    continue
                seen_ids.add(job_id)

                full_url = urljoin(origin, href)
                title_span = a.find("span", class_=lambda c: c and "text-block-base-link" in c) or a
                title = title_span.get_text(" ", strip=True)
                if not title or len(title) < 3:
                    continue

                # Extraer ubicación/departamento del contenedor li padre si está presente
                li = a.find_parent("li")
                meta_text = li.get_text(" | ", strip=True) if li else ""
                location = "Buenos Aires, Argentina (Remoto)" if "remoto" in meta_text.lower() or "remote" in meta_text.lower() else "Buenos Aires, Argentina"

                description = f"Empresa directa: {company_name} | {meta_text[:200]}" if meta_text else f"Empresa directa: {company_name}"

                job_offers.append(
                    JobOffer(
                        title=title,
                        company=company_name,
                        location=location,
                        published_time_text="Recién publicado",
                        url=full_url,
                        job_id=job_id,
                        description=description,
                        portal="teamtailor",
                    )
                )
            except Exception as e:
                self.logger.warning("Error parseando tarjeta Teamtailor (%s): %s", company_name, str(e))
                continue

        return job_offers
