import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "lenis/dist/lenis.css";
import "./globals.css";

const display = localFont({ src: "../fonts/bowlby-one.woff2", variable: "--font-display", display: "swap", fallback: ["Arial Black", "Impact", "sans-serif"] });
const text = localFont({ src: "../fonts/archivo-var.woff2", variable: "--font-text", weight: "100 900", declarations: [{ prop: "font-stretch", value: "62% 125%" }], display: "swap", fallback: ["Helvetica Neue", "Arial", "sans-serif"] });

export const metadata: Metadata = {
  title: "RIDE energy drink",
  description: "RIDE is an energy drink made in Sri Lanka by Cargills. Classic, Red Berry, Sugar Free and Glow Apple, in a 250 ml can.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a2196" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
