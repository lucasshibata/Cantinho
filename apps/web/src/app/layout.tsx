import type { Metadata, Viewport } from "next";
import { Pixelify_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import "./globals.css";

/** Pixel font for the game names in the lobby (`font-pixel`); self-hosted by Next at build time. */
const pixelify = Pixelify_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-pixelify",
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: APP_TAGLINE,
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0b0618",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={pixelify.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
