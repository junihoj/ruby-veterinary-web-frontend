import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Merriweather } from "next/font/google";

import { AppProviders } from "@/shared/providers/app-providers";

import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const merriweather = Merriweather({
  variable: "--font-merriweather",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Ruby Veterinary Clinic",
    template: "%s · Ruby Veterinary Clinic",
  },
  description:
    "Compassionate veterinary care for pets in London, with a 24/7 emergency line.",
};

/**
 * Root layout contains only html/body, fonts, global CSS and providers.
 * It never reads cookies — owner and staff shells own their own session
 * boundaries so public pages stay static/ISR.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${merriweather.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
