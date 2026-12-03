/**
 * Contratos de datos para el flujo de Onboarding y Preferencias de Usuario.
 * Diseñado para persistencia local hoy y migración 1:1 a Supabase (`user_preferences`) mañana.
 */

export const MACRO_ZONES = [
  "CABA",
  "GBA Zona Norte",
  "GBA Zona Oeste",
  "GBA Zona Sur",
  "Córdoba",
  "Rosario",
  "Mendoza",
  "Interior / Otra provincia",
  "Remoto / Híbrido",
] as const;

export type MacroZone = (typeof MACRO_ZONES)[number];

export type WorkSchedule = "full_time" | "part_time" | "any";

export interface WorkScheduleOption {
  id: WorkSchedule;
  label: string;
  description: string;
}

export const WORK_SCHEDULES: readonly WorkScheduleOption[] = [
  {
    id: "full_time",
    label: "Full-time",
    description: "Jornada completa",
  },
  {
    id: "part_time",
    label: "Part-time",
    description: "Media jornada",
  },
  {
    id: "any",
    label: "Indistinto",
    description: "Cualquier modalidad horaria",
  },
] as const;

export interface UserPreferences {
  macroZones: MacroZone[];
  schedule: WorkSchedule;
  updatedAt: string | null;
}

export type OnboardingStep = 1 | 2 | 3;
