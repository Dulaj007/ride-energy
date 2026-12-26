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

const picture = site && { url: `${site}og.jpg`, width: 1200, height: 630, type: "image/jpeg", alt: "A blue RIDE can stands in for the I in the word RIDE" };

export const metadata: Metadata = {
  title,
  description,
  applicationName: "RIDE",
  ...(site && { alternates: { canonical: site } }),
  openGraph: { title, description, type: "website", siteName: "RIDE", locale: "en_LK", ...(picture && { url: site, images: [picture] }) },
  twitter: { card: "summary_large_image", title, description, ...(picture && { images: [picture] }) },
  robots: { index: true, follow: true, "max-image-preview": "large" },
  // All of these are relative, so they are also found in a sub-folder.
  icons: {
    icon: [{ url: "./favicon.ico", sizes: "48x48" }, { url: "./icon.svg", type: "image/svg+xml", sizes: "any" }],
    apple: { url: "./icons/apple.png", sizes: "180x180" },
  },
  manifest: "./manifest.webmanifest",
  appleWebApp: { title: "RIDE" },
  // The footer has real links for the telephone, other numbers are not one.
  formatDetection: { telephone: false },
};

/** What the page is about, for search engines. */
const facts = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description,
  inLanguage: "en",
  ...(site && { url: site, image: `${site}og.jpg` }),
  about: {
    "@type": "Brand",
    name: "RIDE",
    description: "Energy drink in four flavours: Classic, Red Berry, Sugar Free and Glow Apple.",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a2196", colorScheme: "only light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script marks the page before it is drawn. Without the mark it shows the flat version, see globals.css.
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: 'document.documentElement.classList.add("js")' }} />
      </head>
      <body>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(facts) }} />
      </body>
    </html>
  );
}
