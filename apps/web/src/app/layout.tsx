import type { Metadata, Viewport } from "next";
import { Jersey_15 } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import "./globals.css";

/**
 * Chunky arcade font for titles (`title-pop`, `font-pixel`). Very wide (1em per letter) and only
 * has weight 400: short texts only. It is Press Start 2P with the accented capitals redrawn (the
 * original squeezes them until they look like lowercase), under the OFL license in `fonts/`.
 */
const arcade = localFont({
  src: "./fonts/cantinho-arcade.woff2",
  weight: "400",
  display: "swap",
  variable: "--font-arcade",
});

/** Pixel font of all the regular text (`font-display`, the body font). Only has weight 400. */
const jerseyText = Jersey_15({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-jersey-text",
});

/**
 * Only º and ª (own drawing, same metrics as Jersey 15). In Jersey they are plain copies of "o" and
 * "a", so "1º" read as "1o". `unicode-range` keeps every other character in Jersey.
 */
const ordinals = localFont({
  src: "./fonts/cantinho-ordinals.woff2",
  weight: "400",
  display: "swap",
  variable: "--font-ordinals",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+AA, U+BA" }],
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
    <html lang="pt-BR" className={`${arcade.variable} ${jerseyText.variable} ${ordinals.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
