import {
  MACRO_ZONES,
  MacroZone,
  UserPreferences,
  WORK_SCHEDULES,
  WorkSchedule,
} from "@/types/onboarding";

const PREFERENCES_STORAGE_KEY = "agarra_la_pala_preferences_v1";

const VALID_ZONES = new Set<string>(MACRO_ZONES);
const VALID_SCHEDULES = new Set<string>(WORK_SCHEDULES.map((s) => s.id));

export const DEFAULT_PREFERENCES: UserPreferences = {
  macroZones: [],
  schedule: "any",
  updatedAt: null,
};

/**
 * Lee las preferencias guardadas en localStorage de forma segura (SSR-safe y tolerante a datos corruptos).
 * TODO (Fase SaaS): Reemplazar o sincronizar con tabla `user_preferences` en Supabase.
 */
export function loadPreferences(): UserPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_PREFERENCES;
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;

    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const macroZones = Array.isArray(parsed.macroZones)
      ? parsed.macroZones.filter(
          (z): z is MacroZone => typeof z === "string" && VALID_ZONES.has(z)
        )
      : [];

    const schedule: WorkSchedule =
      typeof parsed.schedule === "string" && VALID_SCHEDULES.has(parsed.schedule)
        ? (parsed.schedule as WorkSchedule)
        : "any";

    const updatedAt =
      typeof parsed.updatedAt === "string" ? parsed.updatedAt : null;

    return { macroZones, schedule, updatedAt };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/**
 * Persiste las preferencias del usuario en localStorage y devuelve el objeto actualizado.
 * TODO (Fase SaaS): Persistir en Supabase para el usuario autenticado.
 */
export function savePreferences(
  prefs: Omit<UserPreferences, "updatedAt">
): UserPreferences {
  const next: UserPreferences = {
    macroZones: Array.from(new Set(prefs.macroZones)),
    schedule: prefs.schedule,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Silencioso si el navegador bloquea storage (modo privado estricto / cuota llena)
    }
  }

  return next;
}

/**
 * Indica si el usuario ya configuró alguna preferencia personalizada.
 */
export function hasCustomPreferences(prefs: UserPreferences): boolean {
  return prefs.macroZones.length > 0 || prefs.schedule !== "any";
}
