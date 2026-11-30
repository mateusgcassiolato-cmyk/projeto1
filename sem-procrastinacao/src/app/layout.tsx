import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { AppBoot } from "@/components/AppBoot";
import { FocusBanner, FocusHost } from "@/components/FocusMode";
import { QuickCapture } from "@/components/QuickCapture";
import { Celebration } from "@/components/Celebration";

export const metadata: Metadata = {
  title: "Sem Procrastinação",
  description: "Produtividade em blocos de tempo para o cérebro criativo.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, title: "Sem Procrastinação", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="font-sans antialiased">
        <AppBoot />
        <main className="mx-auto min-h-screen max-w-xl px-4 pb-28 pt-5">{children}</main>
        <FocusBanner />
        <QuickCapture />
        <BottomNav />
        <FocusHost />
        <Celebration />
      </body>
    </html>
  );
}
