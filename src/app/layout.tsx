import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Tiempos is a commercial foundry font; Source Serif 4 provides a matching editorial web fallback
// when local Tiempos Headline / Tiempos Text font files are not installed or self-hosted.
const tiemposFallback = Source_Serif_4({
  variable: "--font-tiempos-fallback",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
};

export const metadata: Metadata = {
  title: "Crystal People (Lite) — Continuous Monthly Performance Check-ins",
  description:
    "Monthly performance check-in workspace for Crystal Group managers and employees.",
  openGraph: {
    title: "Crystal People (Lite) — Continuous Monthly Performance Check-ins",
    description:
      "Monthly performance check-in workspace for Crystal Group managers and employees.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Crystal People (Lite) — Continuous Monthly Performance Check-ins",
    description:
      "Monthly performance check-in workspace for Crystal Group managers and employees.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${tiemposFallback.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-white text-[#171a1b] font-sans flex flex-col selection:bg-[#171a1b]/10 selection:text-[#171a1b]">
        {children}
      </body>
    </html>
  );
}
