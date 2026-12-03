"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, SlidersHorizontal } from "lucide-react";
import { MacroZone, WorkSchedule } from "@/types/onboarding";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
} from "@/lib/preferences";
import PreferencesSelector from "./PreferencesSelector";

/**
 * Pantalla 3 del Onboarding: Cuestionario simple de Preferencias (macro-zonas + jornada).
 * Guarda las preferencias en localStorage (listo para migrar a Supabase) y redirige al feed.
 */
export default function StepPreferences() {
  const router = useRouter();
  const [macroZones, setMacroZones] = useState<MacroZone[]>(
    DEFAULT_PREFERENCES.macroZones
  );
  const [schedule, setSchedule] = useState<WorkSchedule>(
    DEFAULT_PREFERENCES.schedule
  );

  useEffect(() => {
    const saved = loadPreferences();
    setMacroZones(saved.macroZones);
    setSchedule(saved.schedule);
  }, []);

  const handleToggleZone = (zone: MacroZone) => {
    setMacroZones((prev) =>
      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
    );
  };

  const handleFinish = () => {
    savePreferences({ macroZones, schedule });
    router.push("/");
  };

  return (
    <div className="flex flex-1 flex-col justify-between">
      <div>
        <div className="mb-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3878]/10 px-2.5 py-1 text-[11px] font-bold text-[#0D3878]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Editable en 1 toque cuando quieras
          </div>
          <h1 className="font-brand mt-2.5 text-2xl font-extrabold tracking-tight text-[#0D3878]">
            Tus preferencias
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-gray-600">
            Contanos qué zonas y jornada preferís para acomodar tu feed desde el primer día.
          </p>
        </div>

        <PreferencesSelector
          macroZones={macroZones}
          schedule={schedule}
          onToggleZone={handleToggleZone}
          onClearZones={() => setMacroZones([])}
          onSelectSchedule={setSchedule}
        />
      </div>

      {/* CTA final */}
      <div className="mt-6">
        <button
          type="button"
          onClick={handleFinish}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-emerald-700 active:scale-[0.98]"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Guardar y ver ofertas</span>
        </button>
      </div>
    </div>
  );
}
