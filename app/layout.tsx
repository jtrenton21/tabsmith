import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "tabsmith — turn a few links into one custom view",
  description:
    "Paste 3–5 URLs and a goal; an LLM builds a single interactive view — comparison table, itinerary, study guide, or summary board. An open homage to the GenTabs concept.",
  metadataBase: new URL("https://tabsmith.local"),
  openGraph: {
    title: "tabsmith",
    description: "Turn a few links + a goal into one custom interactive view.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
