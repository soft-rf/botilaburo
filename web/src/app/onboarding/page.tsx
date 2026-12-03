import type { Metadata } from "next";
import OnboardingFlow from "@/components/onboarding/OnboardingFlow";

export const metadata: Metadata = {
  title: "Comenzar — Agarra la pala",
  description: "Configurá tu acceso, tus CVs y tus preferencias de búsqueda laboral.",
};

export default function OnboardingPage() {
  return <OnboardingFlow />;
}
