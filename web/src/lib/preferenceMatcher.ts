import { Job } from "@/lib/supabase";
import { MacroZone, UserPreferences, WorkSchedule } from "@/types/onboarding";

export interface PreferenceMatch {
  score: number;
  matchedZone: MacroZone | null;
  matchedSchedule: boolean;
}

const normalize = (text: string): string =>
  (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Diccionario liviano de equivalencias para macro-zonas y las 23 provincias de Argentina.
 * Se ejecuta 100% en cliente (0ms) sin llamadas externas.
 */
const ZONE_KEYWORDS: Record<MacroZone, readonly string[]> = {
  "Remoto / Híbrido": [
    "remoto",
    "remote",
    "hibrido",
    "hybrid",
    "home office",
    "teletrabajo",
    "desde casa",
    "trabajo remoto",
    "modalidad hibrida",
  ],
  CABA: [
    "caba",
    "capital federal",
    "ciudad autonoma",
    "ciudad de buenos aires",
    "microcentro",
    "palermo",
    "belgrano",
    "recoleta",
    "puerto madero",
    "caballito",
    "almagro",
    "villa crespo",
    "colegiales",
    "nunez",
    "san telmo",
    "retiro",
    "balvanera",
    "flores",
    "villa urquiza",
    "barracas",
    "parque patricios",
    "monserrat",
    "san nicolas",
    "chacarita",
    "devoto",
  ],
  "GBA Zona Norte": [
    "zona norte",
    "gba norte",
    "vicente lopez",
    "san isidro",
    "olivos",
    "martinez",
    "tigre",
    "pilar",
    "escobar",
    "san fernando",
    "munro",
    "florida",
    "pacheco",
    "nordelta",
    "beccar",
    "boulogne",
    "garin",
    "tortuguitas",
    "malvinas argentinas",
    "san martin",
    "don torcuato",
  ],
  "GBA Zona Oeste": [
    "zona oeste",
    "gba oeste",
    "moron",
    "ramos mejia",
    "castelar",
    "ituzaingo",
    "merlo",
    "moreno",
    "san justo",
    "la matanza",
    "haedo",
    "ciudadela",
    "caseros",
    "tres de febrero",
    "hurlingham",
    "el palomar",
    "san antonio de padua",
  ],
  "GBA Zona Sur": [
    "zona sur",
    "gba sur",
    "avellaneda",
    "lanus",
    "lomas de zamora",
    "quilmes",
    "banfield",
    "temperley",
    "adrogue",
    "berazategui",
    "florencio varela",
    "ezeiza",
    "esteban echeverria",
    "monte grande",
    "almirante brown",
    "burzaco",
    "wilde",
    "gerli",
    "bernal",
    "sarandi",
  ],
  "Buenos Aires (Interior)": [
    "la plata",
    "mar del plata",
    "bahia blanca",
    "tandil",
    "zarate",
    "campana",
    "lujan",
    "pergamino",
    "junin",
    "olavarria",
    "necochea",
    "azul",
    "chascomus",
    "pinamar",
    "villa gesell",
    "interior de buenos aires",
  ],
  Córdoba: [
    "cordoba",
    "villa carlos paz",
    "rio cuarto",
    "villa maria",
    "san francisco",
  ],
  "Santa Fe": [
    "santa fe",
    "rosario",
    "rafaela",
    "venado tuerto",
    "reconquista",
    "villa constitucion",
  ],
  Mendoza: [
    "mendoza",
    "godoy cruz",
    "guaymallen",
    "lujan de cuyo",
    "maipu",
    "san rafael",
  ],
  Catamarca: ["catamarca", "san fernando del valle"],
  Chaco: ["chaco", "resistencia", "saenz pena"],
  Chubut: ["chubut", "comodoro rivadavia", "puerto madryn", "trelew", "rawson"],
  Corrientes: ["corrientes", "goya"],
  "Entre Ríos": ["entre rios", "parana", "concordia", "gualeguaychu"],
  Formosa: ["formosa"],
  Jujuy: ["jujuy", "san salvador de jujuy"],
  "La Pampa": ["la pampa", "santa rosa", "general pico"],
  "La Rioja": ["la rioja"],
  Misiones: ["misiones", "posadas", "iguazu", "obera"],
  Neuquén: ["neuquen", "vaca muerta", "plottier", "san martin de los andes"],
  "Río Negro": ["rio negro", "bariloche", "viedma", "cipolletti", "general roca"],
  Salta: ["salta"],
  "San Juan": ["san juan"],
  "San Luis": ["san luis", "villa mercedes"],
  "Santa Cruz": ["santa cruz", "rio gallegos", "caleta olivia"],
  "Santiago del Estero": ["santiago del estero", "la banda"],
  "Tierra del Fuego": ["tierra del fuego", "ushuaia", "rio grande"],
  Tucumán: ["tucuman", "san miguel de tucuman", "yerba buena"],
};

const SCHEDULE_KEYWORDS: Record<Exclude<WorkSchedule, "any">, readonly string[]> = {
  part_time: [
    "part time",
    "part-time",
    "parttime",
    "media jornada",
    "medio tiempo",
    "4 hs",
    "4 horas",
    "4hrs",
    "5 hs",
    "5 horas",
    "6 hs",
    "6 horas",
    "turno manana",
    "turno tarde",
    "fines de semana",
    "franquero",
  ],
  full_time: [
    "full time",
    "full-time",
    "fulltime",
    "tiempo completo",
    "jornada completa",
    "8 hs",
    "8 horas",
    "9 hs",
    "9 horas",
    "lunes a viernes",
  ],
};

function matchesAnyKeyword(haystack: string, keywords: readonly string[]): boolean {
  return keywords.some((kw) => haystack.includes(kw));
}

/**
 * Evalúa qué tan bien encaja un aviso con las preferencias elegidas.
 * Solo se usa para ordenar arriba las mejores coincidencias (nunca para ocultar avisos).
 */
export function evaluateJobPreferences(
  job: Job,
  prefs: UserPreferences
): PreferenceMatch {
  if (prefs.macroZones.length === 0 && prefs.schedule === "any") {
    return { score: 0, matchedZone: null, matchedSchedule: false };
  }

  const locationAndTitle = normalize(`${job.location || ""} ${job.title || ""}`);
  const fullText = normalize(
    `${job.title || ""} ${job.location || ""} ${job.full_description || ""}`
  );

  let matchedZone: MacroZone | null = null;
  for (const zone of prefs.macroZones) {
    const keywords = ZONE_KEYWORDS[zone];
    // Para Remoto/Híbrido buscamos también en la descripción; para zonas geográficas priorizamos ubicación + título
    const target = zone === "Remoto / Híbrido" ? fullText : locationAndTitle;
    if (matchesAnyKeyword(target, keywords)) {
      matchedZone = zone;
      break;
    }
  }

  let matchedSchedule = false;
  if (prefs.schedule !== "any") {
    matchedSchedule = matchesAnyKeyword(fullText, SCHEDULE_KEYWORDS[prefs.schedule]);
  }

  const score = (matchedZone ? 2 : 0) + (matchedSchedule ? 1 : 0);
  return { score, matchedZone, matchedSchedule };
}

/**
 * Ordena una lista de ofertas poniendo arriba las que coinciden con las preferencias del usuario,
 * manteniendo el orden cronológico original como desempate y sin ocultar ninguna oferta.
 */
export function sortJobsByPreferences(
  jobs: Job[],
  prefs: UserPreferences
): { job: Job; match: PreferenceMatch }[] {
  const hasPrefs = prefs.macroZones.length > 0 || prefs.schedule !== "any";
  if (!hasPrefs) {
    return jobs.map((job) => ({
      job,
      match: { score: 0, matchedZone: null, matchedSchedule: false },
    }));
  }

  return jobs
    .map((job, originalIndex) => ({
      job,
      match: evaluateJobPreferences(job, prefs),
      originalIndex,
    }))
    .sort((a, b) => {
      if (b.match.score !== a.match.score) {
        return b.match.score - a.match.score;
      }
      return a.originalIndex - b.originalIndex;
    })
    .map(({ job, match }) => ({ job, match }));
}
