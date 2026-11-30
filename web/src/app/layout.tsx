import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Agarra la pala - Ofertas de Empleo en Tiempo Real",
  description: "Monitoreo y filtrado inteligente de ofertas de empleo recién publicadas",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Agarra la pala",
  },
  icons: {
    icon: "/logo.svg?v=2",
    shortcut: "/logo.svg?v=2",
    apple: "/logo.svg?v=2",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0D3878" },
    { media: "(prefers-color-scheme: dark)", color: "#0D3878" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${plusJakarta.variable} bg-[#0D3878]`}>
      <body className="min-h-screen bg-[#0D3878] text-[#1F2937] antialiased selection:bg-[#F36F21] selection:text-white">
        {children}
      </body>
    </html>
  );
}
