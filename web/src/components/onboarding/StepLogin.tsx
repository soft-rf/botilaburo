"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sparkles, FileText, SlidersHorizontal, Loader2, ShieldCheck } from "lucide-react";

interface StepLoginProps {
  onContinue: () => void;
}

/**
 * Pantalla 1 del Onboarding: Registro / Ingreso en 2 toques con Google (UI visual).
 * TODO (Fase SaaS): Conectar con `supabase.auth.signInWithOAuth({ provider: "google" })`.
 */
export default function StepLogin({ onContinue }: StepLoginProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleClick = () => {
    if (isLoading) return;
    setIsLoading(true);
    // Simulación breve de respuesta visual antes de pasar al Paso 2
    window.setTimeout(() => {
      setIsLoading(false);
      onContinue();
    }, 350);
  };

  return (
    <div className="flex flex-1 flex-col justify-between">
      {/* Cabecera de marca */}
      <div className="relative overflow-hidden rounded-3xl bg-[#0D3878] px-6 py-7 text-center text-white shadow-md">
        <img
          src="/logo.svg?v=2"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -left-3 inset-y-0 h-full w-auto object-contain opacity-[0.18]"
        />
        <div className="relative z-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-white/10 p-2 backdrop-blur-sm border border-white/15">
            <img
              src="/logo.svg?v=2"
              alt="Agarra la pala"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="font-brand mt-3.5 text-[28px] font-extrabold tracking-tight text-white">
            Agarra la <span className="text-emerald-400">pala</span>
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-blue-100/90">
            Ofertas recién publicadas, ordenadas según tu perfil y sin ruido.
          </p>
        </div>
      </div>

      {/* Beneficios breves */}
      <div className="my-6 space-y-3">
        <div className="flex items-start gap-3 rounded-2xl border border-gray-200/80 bg-white p-3.5 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D3878]/10 text-[#0D3878]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0D3878]">Entrás en 2 toques</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-gray-500">
              Sin contraseñas largas ni formularios eternos.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-gray-200/80 bg-white p-3.5 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0D3878]">Hasta 3 CVs en paralelo</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-gray-500">
              Buscá en distintos rubros al mismo tiempo sin mezclar resultados.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-gray-200/80 bg-white p-3.5 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F36F21]">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0D3878]">Preferencias que priorizan, no bloquean</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-gray-500">
              Te mostramos primero tu zona y jornada ideal, sin ocultarte otras opciones.
            </p>
          </div>
        </div>
      </div>

      {/* CTA principal: Google Login (UI) */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={handleGoogleClick}
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-3 rounded-2xl border border-gray-300 bg-white px-4 py-3.5 text-sm font-semibold text-[#1F2937] shadow-sm transition-all duration-200 ease-out hover:border-gray-400 hover:bg-gray-50 active:scale-[0.98] disabled:opacity-70"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-[#0D3878]" />
              <span>Conectando...</span>
            </>
          ) : (
            <>
              <svg
                className="h-5 w-5 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.94 6.72-4.94z"
                />
              </svg>
              <span>Continuar con Google</span>
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>Modo vista previa UI · Auth real se conecta en la próxima fase</span>
        </div>

        <div className="pt-1 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-[#0D3878] underline-offset-4 hover:underline"
          >
            Volver al acceso actual con PIN
          </Link>
        </div>
      </div>
    </div>
  );
}
