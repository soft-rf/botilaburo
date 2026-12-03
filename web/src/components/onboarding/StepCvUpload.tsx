"use client";

import React from "react";
import { Upload, FileText, ArrowRight, ShieldCheck, Info } from "lucide-react";

interface StepCvUploadProps {
  onSkip: () => void;
}

const CV_SLOTS = [
  { id: 1, title: "CV #1 · Perfil principal", example: "Ej: Soporte IT / Mesa de ayuda" },
  { id: 2, title: "CV #2 · Perfil alternativo", example: "Ej: Desarrollo Web / Sistemas" },
  { id: 3, title: "CV #3 · Perfil opcional", example: "Ej: Administración / Atención al cliente" },
] as const;

/**
 * Pantalla 2 del Onboarding: Carga de hasta 3 CVs en PDF (mín. 1, máx. 3).
 * Estado actual: botón de carga deshabilitado ("Próximamente") + botón habilitado "Saltar este paso"
 * que lleva directo al cuestionario de preferencias.
 * TODO (Fase Matching Multi-CV): Conectar input file PDF + validación en 5 capas por archivo.
 */
export default function StepCvUpload({ onSkip }: StepCvUploadProps) {
  return (
    <div className="flex flex-1 flex-col justify-between">
      <div>
        {/* Título y explicación */}
        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0D3878]/10 px-2.5 py-1 text-[11px] font-bold text-[#0D3878]">
            <FileText className="h-3.5 w-3.5" />
            Mínimo 1 · Máximo 3 CVs
          </div>
          <h1 className="font-brand mt-2.5 text-2xl font-extrabold tracking-tight text-[#0D3878]">
            Cargá tus CVs
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
            Validamos cada PDF por separado al instante. Si alguno tiene un error, te avisamos
            exactamente cuál corregir y seguimos con los que sí pasaron.
          </p>
        </div>

        {/* Slots visuales de hasta 3 CVs (listos para conectar carga real) */}
        <div className="space-y-2.5">
          {CV_SLOTS.map((slot) => (
            <div
              key={slot.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-gray-300 bg-white/80 p-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-400">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-700 truncate">{slot.title}</p>
                  <p className="mt-0.5 text-[11px] text-gray-400 truncate">{slot.example}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-500">
                Vacío
              </span>
            </div>
          ))}
        </div>

        {/* Nota de privacidad y validación */}
        <div className="mt-4 space-y-2 rounded-2xl border border-blue-100 bg-blue-50/70 p-3.5 text-[11.5px] text-[#0D3878]">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="leading-snug">
              <span className="font-bold">Privacidad primero:</span> solo leemos tu perfil laboral
              (hasta 2 MB por PDF) y descartamos el archivo original al instante.
            </p>
          </div>
          <div className="flex items-start gap-2 text-[#0D3878]/80">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-snug">
              La carga automática de CVs se habilitará pronto. Por ahora podés saltar este paso y
              configurar tus preferencias.
            </p>
          </div>
        </div>
      </div>

      {/* Acciones inferiores: Cargar CV (deshabilitado) + Saltar este paso (habilitado) */}
      <div className="mt-6 space-y-2.5">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-gray-300 bg-gray-100 px-4 py-3.5 text-sm font-semibold text-gray-400"
        >
          <Upload className="h-4 w-4" />
          <span>Cargar CV en PDF</span>
          <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-500">
            Próximamente
          </span>
        </button>

        <button
          type="button"
          onClick={onSkip}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0D3878] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-[#082654] active:scale-[0.98]"
        >
          <span>Saltar este paso</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
