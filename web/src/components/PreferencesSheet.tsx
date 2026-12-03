"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X, SlidersHorizontal, CheckCircle2 } from "lucide-react";
import { MacroZone, UserPreferences, WorkSchedule } from "@/types/onboarding";
import { savePreferences } from "@/lib/preferences";
import PreferencesSelector from "@/components/onboarding/PreferencesSelector";

interface PreferencesSheetProps {
  isOpen: boolean;
  initialPreferences: UserPreferences;
  onClose: () => void;
  onSaved: (next: UserPreferences) => void;
}

/**
 * Panel liviano (bottom-sheet) para editar preferencias de búsqueda en 1 toque desde el feed.
 * Reutiliza `PreferencesSelector` sin duplicar UI y persiste en localStorage (listo para Supabase).
 */
export default function PreferencesSheet({
  isOpen,
  initialPreferences,
  onClose,
  onSaved,
}: PreferencesSheetProps) {
  const [macroZones, setMacroZones] = useState<MacroZone[]>(
    initialPreferences.macroZones
  );
  const [schedule, setSchedule] = useState<WorkSchedule>(
    initialPreferences.schedule
  );

  // Sincronizar estado interno cada vez que se abre el panel
  useEffect(() => {
    if (isOpen) {
      setMacroZones(initialPreferences.macroZones);
      setSchedule(initialPreferences.schedule);
    }
  }, [isOpen, initialPreferences]);

  // Cerrar con Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleToggleZone = (zone: MacroZone) => {
    setMacroZones((prev) =>
      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
    );
  };

  const handleSave = () => {
    const updated = savePreferences({ macroZones, schedule });
    onSaved(updated);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="preferences-sheet-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-md flex-col rounded-t-3xl bg-[#F3F5F8] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Indicador visual estilo bottom-sheet móvil */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-300 sm:hidden" />

        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0D3878] text-white">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="preferences-sheet-title"
                className="font-brand text-base font-extrabold leading-tight text-[#0D3878]"
              >
                Preferencias rápidas
              </h2>
              <p className="text-[11px] text-gray-500">
                Ajustá zona y jornada en 1 toque
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar preferencias"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm transition hover:bg-gray-100 active:scale-90"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selector reutilizable */}
        <div className="my-4 overflow-y-auto pr-0.5">
          <PreferencesSelector
            compact
            macroZones={macroZones}
            schedule={schedule}
            onToggleZone={handleToggleZone}
            onClearZones={() => setMacroZones([])}
            onSelectSchedule={setSchedule}
          />
        </div>

        {/* Acciones */}
        <div className="space-y-2 border-t border-gray-200 pt-3">
          <button
            type="button"
            onClick={handleSave}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-xs font-bold text-white shadow-sm transition-all duration-200 ease-out hover:bg-emerald-700 active:scale-[0.98]"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Guardar preferencias</span>
          </button>

          <div className="text-center">
            <Link
              href="/onboarding"
              className="text-[11px] font-semibold text-[#0D3878]/80 underline-offset-4 hover:text-[#0D3878] hover:underline"
            >
              Ver vista previa del onboarding (3 pasos)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
