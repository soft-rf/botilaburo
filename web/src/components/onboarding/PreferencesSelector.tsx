"use client";

import React, { useState } from "react";
import { MapPin, Clock, Check, Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import {
  MacroZone,
  OTHER_PROVINCES,
  PRIMARY_MACRO_ZONES,
  WORK_SCHEDULES,
  WorkSchedule,
} from "@/types/onboarding";

interface PreferencesSelectorProps {
  macroZones: MacroZone[];
  schedule: WorkSchedule;
  onToggleZone: (zone: MacroZone) => void;
  onClearZones?: () => void;
  onSelectSchedule: (schedule: WorkSchedule) => void;
  compact?: boolean;
}

/**
 * Selector reutilizable de Preferencias (Macro-zonas + 23 provincias de Argentina + Jornada).
 * Muestra las zonas más frecuentes en 1 toque y un desplegable liviano para el resto de las provincias.
 */
export default function PreferencesSelector({
  macroZones,
  schedule,
  onToggleZone,
  onClearZones,
  onSelectSchedule,
  compact = false,
}: PreferencesSelectorProps) {
  const [showAllProvinces, setShowAllProvinces] = useState(false);

  // Si el usuario tiene provincias secundarias elegidas, mantenerlas visibles aunque el desplegable esté cerrado
  const selectedOtherProvinces = OTHER_PROVINCES.filter((p) =>
    macroZones.includes(p)
  );
  const visibleZones: MacroZone[] = showAllProvinces
    ? [...PRIMARY_MACRO_ZONES, ...OTHER_PROVINCES]
    : [...PRIMARY_MACRO_ZONES, ...selectedOtherProvinces];

  const hiddenCount = OTHER_PROVINCES.length - selectedOtherProvinces.length;

  return (
    <div className={compact ? "space-y-4" : "space-y-5"}>
      {/* Aviso de filosofía: ordenamiento, no bloqueo */}
      <div className="flex items-start gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-[11.5px] text-emerald-900">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <p className="leading-snug">
          <span className="font-bold">Ordenamiento, no bloqueo:</span> priorizamos arriba lo que
          elijas, pero debajo seguís viendo el resto de ofertas viables.
        </p>
      </div>

      {/* Macro-zonas y provincias de Argentina (multi-selección) */}
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#0D3878]" />
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#0D3878]">
              Zonas preferidas
            </h2>
            {macroZones.length > 0 && (
              <span className="rounded-full bg-[#0D3878] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {macroZones.length}
              </span>
            )}
          </div>
          {macroZones.length > 0 && onClearZones && (
            <button
              type="button"
              onClick={onClearZones}
              className="text-[11px] font-semibold text-gray-500 transition hover:text-[#0D3878]"
            >
              Limpiar
            </button>
          )}
        </div>

        <p className="mb-2.5 text-[11.5px] text-gray-500">
          Podés elegir una o varias (opcional).
        </p>

        <div className="flex flex-wrap gap-2">
          {visibleZones.map((zone) => {
            const isSelected = macroZones.includes(zone);
            return (
              <button
                key={zone}
                type="button"
                onClick={() => onToggleZone(zone)}
                aria-pressed={isSelected}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-all duration-200 ease-out active:scale-95 ${
                  isSelected
                    ? "border-[#0D3878] bg-[#0D3878] text-white shadow-sm"
                    : "border-gray-200 bg-white text-gray-700 hover:border-[#0D3878]/40 hover:bg-blue-50/40"
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                <span>{zone}</span>
              </button>
            );
          })}
        </div>

        {/* Botón desplegable para el resto de las provincias de Argentina */}
        <button
          type="button"
          onClick={() => setShowAllProvinces((prev) => !prev)}
          aria-expanded={showAllProvinces}
          className="mt-2.5 inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold text-[#0D3878] transition hover:bg-[#0D3878]/10 active:scale-95"
        >
          {showAllProvinces ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Mostrar menos provincias</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Ver todas las provincias (+{hiddenCount})</span>
            </>
          )}
        </button>
      </section>

      {/* Jornada preferida (selección única) */}
      <section>
        <div className="mb-2.5 flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-[#0D3878]" />
          <h2 className="text-xs font-bold uppercase tracking-wide text-[#0D3878]">
            Jornada preferida
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {WORK_SCHEDULES.map((option) => {
            const isSelected = schedule === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectSchedule(option.id)}
                aria-pressed={isSelected}
                className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-3 text-center transition-all duration-200 ease-out active:scale-95 ${
                  isSelected
                    ? "border-[#0D3878] bg-[#0D3878] text-white shadow-sm"
                    : "border-gray-200 bg-white text-gray-700 hover:border-[#0D3878]/40 hover:bg-blue-50/40"
                }`}
              >
                <span className="text-xs font-bold">{option.label}</span>
                <span
                  className={`mt-0.5 text-[10px] leading-tight ${
                    isSelected ? "text-blue-100" : "text-gray-400"
                  }`}
                >
                  {option.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
