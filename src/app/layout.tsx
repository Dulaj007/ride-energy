import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "lenis/dist/lenis.css";
import "./globals.css";

const display = localFont({ src: "../fonts/bowlby-one.woff2", variable: "--font-display", display: "swap", fallback: ["Arial Black", "Impact", "sans-serif"] });
const text = localFont({ src: "../fonts/archivo-var.woff2", variable: "--font-text", weight: "100 900", declarations: [{ prop: "font-stretch", value: "62% 125%" }], display: "swap", fallback: ["Helvetica Neue", "Arial", "sans-serif"] });

const title = "RIDE energy drink";
const description = "RIDE is an energy drink made in Sri Lanka by Cargills. Classic, Red Berry, Sugar Free and Glow Apple, in a 250 ml can.";
// The picture of a link preview needs a full address, so there is one only when SITE_URL is set for the build.
const site = process.env.SITE_URL ? `${process.env.SITE_URL.replace(/\/+$/, "")}/` : undefined;

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(site && { url: site, images: [{ url: `${site}og.jpg`, width: 1200, height: 630, alt: "A blue RIDE can stands in for the I in the word RIDE" }] }) },
  twitter: { card: "summary_large_image" },
  icons: "./icon.svg", // relative, so it is also found in a sub-folder
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a2196" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script marks the page before it is drawn. Without the mark it shows the flat version, see globals.css.
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.classList.add("js")' }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
