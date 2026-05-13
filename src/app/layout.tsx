import type { Metadata, Viewport } from "next";

import "@/app/globals.css";
import { AppShell } from "@/components/app-shell";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: "SecureDuo Calendar",
  description: "Agenda partage simple et protege pour deux personnes.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "SecureDuo",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="font-sans">
        <PwaRegister />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
