"use client";

import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { OnboardingStep } from "@/types/onboarding";
import StepLogin from "./StepLogin";
import StepCvUpload from "./StepCvUpload";
import StepPreferences from "./StepPreferences";

const TOTAL_STEPS = 3;

const STEP_LABELS: Record<OnboardingStep, string> = {
  1: "Acceso",
  2: "Tus CVs",
  3: "Preferencias",
};

/**
 * Orquestador del flujo de Onboarding en 3 pantallas:
 * 1. Google Login (UI)
 * 2. Carga de hasta 3 CVs (con opción de saltar)
 * 3. Cuestionario rápido de Preferencias (macro-zonas + jornada)
 */
export default function OnboardingFlow() {
  const [step, setStep] = useState<OnboardingStep>(1);

  const handleBack = () => {
    if (step === 2) setStep(1);
    if (step === 3) setStep(2);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F3F5F8] px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[#1F2937]">
      {/* Barra superior: navegación atrás + progreso de 3 pasos */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2">
          <div className="w-20">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-semibold text-[#0D3878] transition-all duration-200 ease-out hover:bg-[#0D3878]/10 active:scale-95"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver
              </button>
            )}
          </div>

          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D3878]/80">
            Paso {step} de {TOTAL_STEPS} · {STEP_LABELS[step]}
          </span>

          <div className="w-20" />
        </div>

        {/* Indicador visual de progreso */}
        <div className="mt-2.5 flex gap-1.5" aria-label={`Progreso: paso ${step} de ${TOTAL_STEPS}`}>
          {([1, 2, 3] as OnboardingStep[]).map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ease-out ${
                idx <= step ? "bg-[#0D3878]" : "bg-gray-300/80"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Contenido de cada pantalla */}
      {step === 1 && <StepLogin onContinue={() => setStep(2)} />}

      {step === 2 && <StepCvUpload onSkip={() => setStep(3)} />}

      {step === 3 && <StepPreferences />}
    </main>
  );
}
