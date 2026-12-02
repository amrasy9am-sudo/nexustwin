import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "NexusTwin · Industrial Digital Twin & Predictive Intelligence",
  description: "Live demo: 3D digital twin, vibration analytics (FFT), anomaly detection, root-cause analysis and what-if simulation for rotating machines. Built by Mohamad Amirul Asyraf.",
  openGraph: { title: "NexusTwin · Industrial Digital Twin", description: "See every machine. Before it fails.", images: ["/img/rig_hero.jpg"] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
