# Agarra la pala (Job Hunter) — Agregador y Filtro Inteligente de Empleos

Sistema modular en Python + Next.js diseñado para resolver un problema concreto en la búsqueda laboral moderna: **el ruido y la fragmentación de portales**.

En lugar de revisar manualmente 5 portales distintos todos los días entre cientos de avisos vencidos, republicados o fuera de perfil, **Agarra la pala** recolecta vacantes recientes (≤ 24h) de múltiples fuentes, elimina el ~90% del ruido mediante filtros locales deterministas (zona, tiempo, palabras clave y huella digital anti-duplicados de 14 días) y centraliza únicamente las oportunidades relevantes en una **Web App Mobile-First** desplegada en Vercel.

> **Estado actual del proyecto:** `v1.0 — MVP Personal en Producción` (corriendo en Vercel + Supabase + Worker local silencioso cada 3 horas).

---

## 1. Arquitectura Actual del Sistema

```text
┌────────────────────────────────────────────────────────────────────┐
│                    Worker / Orquestador (Python)                   │
│  • Playwright reutilizable (1 navegador/portal, pausa cortés 2s)   │
│    └─ Computrabajo, Bumeran, ZonaJobs, Indeed                      │
│  • HTTP ligero sin navegador (Guest API)                           │
│    └─ LinkedIn Argentina                                           │
└─────────────────────────────────┬──────────────────────────────────┘
                                  │
                                  ▼
┌────────────────────────────────────────────────────────────────────┐
│                Pipeline Local de Filtrado (Costo $0)               │
│  1. Filtro Geográfico estricto (CABA, GBA Norte/Oeste, Remoto)     │
│  2. Ventana Temporal (≤ 24 horas / 1440 min)                       │
│  3. Filtro Semántico (inclusiones + lista negra normalizada)       │
│  4. Deduplicador 14 días (ID + huella digital empresa + título)    │
└─────────────────────────────────┬──────────────────────────────────┘
                                  │ Guardado progresivo por portal
                                  │ (ignore_duplicates=True + Heartbeat)
                                  ▼
┌────────────────────────────────────────────────────────────────────┐
│              Base de Datos Cloud — Supabase (PostgreSQL)           │
│              (Respaldo local en data/ofertas_filtradas.csv)        │
└─────────────────────────────────┬──────────────────────────────────┘
                                  │ Lectura/escritura en tiempo real
                                  ▼
┌────────────────────────────────────────────────────────────────────┐
│             Web App Mobile-First — Next.js + Tailwind              │
│                        Desplegada en Vercel                        │
│  • Acceso por PIN • Filtro por portal • Vista previa en modal      │
│  • Contador en vivo de última sync • Borrado selectivo/masivo      │
└────────────────────────────────────────────────────────────────────┘
```

### Capacidades implementadas en v1.0
1. **5 Portales Integrados:** Computrabajo, Bumeran, ZonaJobs, LinkedIn (Guest API sin login) e Indeed (1 búsqueda general).
2. **Motor Optimizado y Responsable:**
   * Reutiliza 1 instancia de Chromium por portal y bloquea `image`/`media`/`font` donde corresponde.
   * Aplica pausa cortés uniforme de **2 segundos** entre solicitudes (`BaseScraper`).
   * Ejecuta en modo silencioso (*headless*) cada **3 horas** con guardado progresivo por portal y registro de *heartbeat*.
3. **Filtros Quirúrgicos Locales (sin costo de APIs LLM):**
   * **Zona:** CABA (y barrios reconocidos), San Martín, Tres de Febrero, Vicente López, San Isidro y Remoto/Híbrido.
   * **Tiempo:** Solo ofertas publicadas/actualizadas en las últimas **24 horas**.
   * **Perfil Semántico (`config/profile.json`):** Normaliza mayúsculas y tildes; soporta roles IT/Soporte, Desarrollo Web/Full Stack Junior & Freelance, Farmacia Comercial y Administrativo, descartando rubros no deseados y seniorities fuera de rango.
   * **Anti-Duplicados en 2 Capas:** Caché local de **14 días** por ID + huella digital `(empresa + título)` y protección `ignore_duplicates=True` en Supabase para que ninguna oferta descartada o postulada vuelva a aparecer en *Nuevas*.
4. **Web App Mobile-First (`web/`):**
   * Branding propio (**Agarra la pala** + `logo.svg` + favicon).
   * Indicador en tiempo real de última sincronización y cuenta regresiva hacia el próximo ciclo.
   * Gestión de estados (**Nuevas**, **Postuladas**, **Descartadas**) con selección individual/masiva y borrado seguro en Supabase.
   * Saneamiento de URLs canónicas para abrir correctamente en apps móviles (Computrabajo, LinkedIn, Bumeran, ZonaJobs).

---

## 2. Estructura del Repositorio

```text
botilabu/
├── config/
│   ├── urls.json                 # Búsquedas habilitadas por portal, zona y rol
│   └── profile.json              # Palabras clave positivas, exclusiones y zonas
├── data/                         # Caché y respaldo CSV local (ignorado en Git)
│   ├── history_24h.json          # Caché persistente de 14 días (IDs + huellas)
│   └── ofertas_filtradas.csv     # Respaldo tabular de ofertas aprobadas
├── src/
│   ├── models/job.py             # Dataclass tipada JobOffer
│   ├── scrapers/
│   │   ├── base.py               # BaseScraper (Playwright reutilizable + pausa 2s + bloqueo media)
│   │   ├── computrabajo.py       # Scraper Computrabajo Argentina
│   │   ├── bumeran.py            # Scraper Bumeran Argentina
│   │   ├── zonajobs.py           # Scraper ZonaJobs Argentina
│   │   ├── linkedin.py           # Scraper HTTP ligero LinkedIn (sin login)
│   │   └── indeed.py             # Scraper Indeed Argentina
│   ├── utils/
│   │   ├── location_filter.py    # Filtro geográfico estricto
│   │   ├── time_filter.py        # Normalización temporal (≤ 24h)
│   │   ├── keyword_filter.py     # Filtro semántico normalizado
│   │   ├── deduplicator.py       # Caché de 14 días + huella digital empresa+título
│   │   └── database.py           # Cliente Supabase (ignore_duplicates + heartbeat)
│   └── main.py                   # Orquestador progresivo (--loop cada 3h, --visible opcional)
├── web/                          # Frontend Next.js 14 + Tailwind (Vercel)
│   ├── public/logo.svg           # Logo principal y favicon
│   ├── preview.html              # Visor local sin dependencias (doble clic en Chrome)
│   ├── package.json
│   └── src/
│       ├── app/                  # layout.tsx, globals.css, page.tsx
│       └── lib/supabase.ts       # Cliente y tipado TypeScript
├── iniciar_segundo_plano.bat     # Arranque silencioso en Windows (pythonw --loop)
├── detener_segundo_plano.bat     # Detención limpia en Windows
├── BUGS_LOG.md                   # Plantilla de registro de pruebas en campo
├── WEB_README.md                 # Esquema SQL, RLS y notas de monetización
└── README.md                     # Documentación principal
```

---

## 3. Puesta en Marcha Rápida

### Backend / Worker Local (Windows)
1. Activar entorno virtual e instalar dependencias:
   ```powershell
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   playwright install chromium
   ```
2. Configurar `.env` en la raíz:
   ```env
   SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
   SUPABASE_ANON_KEY=tu-publishable-key
   ```
3. Ejecutar:
   * **Segundo plano invisible (recomendado):** doble clic en [`iniciar_segundo_plano.bat`](iniciar_segundo_plano.bat) (para apagar: [`detener_segundo_plano.bat`](detener_segundo_plano.bat)).
   * **En consola con logs (sin ventanas de navegador, cada 3h):**
     ```powershell
     .\venv\Scripts\python.exe src/main.py --loop
     ```
   * **Una sola corrida visual (depuración):**
     ```powershell
     .\venv\Scripts\python.exe src/main.py --visible
     ```

### Frontend Web (Vercel)
* Conectar el repositorio en **Vercel** con `Root Directory = web` y configurar:
  * `NEXT_PUBLIC_SUPABASE_URL`
  * `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  * `NEXT_PUBLIC_APP_PIN`
* Para pruebas locales sin Node.js, abrir [`web/preview.html`](web/preview.html) en Chrome.

---

## 4. Roadmap — De MVP Personal a Plataforma SaaS

### ✅ Etapa 1: MVP Personal en Producción *(Completada)*
- [x] Pipeline modular multi-portal (Computrabajo, Bumeran, ZonaJobs, LinkedIn, Indeed).
- [x] Filtros locales de zona, tiempo (24h), keywords y deduplicador de 14 días con huella digital.
- [x] Base de datos en Supabase + Web App mobile-first desplegada en Vercel con branding propio.
- [x] Optimización de sesión Playwright, bloqueo de medios, pausa cortés 2s y ciclo de 3h.

### 🔜 Etapa 2: Observabilidad y Portales Corporativos (ATS) *(Próximos Pasos)*
- [ ] **Health Checks y Monitoreo (`source_health`):** Registrar por cada corrida el estado de cada fuente (`ok` / `empty` / `blocked` / `error`), cantidad extraída y latencia, con alerta automática si una fuente devuelve 0 ofertas durante 2 ciclos seguidos.
- [ ] **Tests automatizados (`pytest`):** Fixtures HTML locales para validar parsers y filtros antes de cada commit.
- [ ] **Conectores Genéricos de ATS Corporativos:** Soportar portales propios de empresas (Farmacity, Hospital Italiano, etc.) mediante adaptadores reutilizables por motor ATS (ej. **HiringRoom**, **Workday**, **SuccessFactors**, **Greenhouse/Lever**), permitiendo sumar decenas de empresas por configuración.
- [ ] **Purga automática de historial antiguo (> 24h/7d) en Supabase.**

### 🚀 Etapa 3: Evolución a SaaS Multi-Usuario *(Visión Producto)*
- [ ] **Desacoplamiento Ingesta vs. Filtrado:** Worker centralizado en servidor cloud (VPS / GitHub Actions) que guarda ofertas normalizadas sin filtrar por un único perfil.
- [ ] **Autenticación Multi-Usuario:** Reemplazar PIN por **Supabase Auth + Google Login**, con tablas `user_profiles` (zonas y keywords por usuario) y `user_job_actions` (`applied`/`discarded` por usuario).
- [ ] **Modelo Freemium:** Plan gratuito con anuncios no invasivos + Plan Pro con alertas instantáneas (Push / Telegram) y filtros ilimitados.
