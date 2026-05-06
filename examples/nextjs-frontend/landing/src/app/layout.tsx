import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import ThemeSwitcher from "@/components/ThemeSwitcher";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  // Common code weights for terminal-style blocks
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Magneto AI — AI Reasoning & Agent Control Plane",
  description: "Orchestrate multi-agent AI tasks with security guardrails, knowledge graphs, memory persistence, and streaming output. Ship features 3-5x faster.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    title: "Magneto AI — AI Reasoning & Agent Control Plane",
    description: "Orchestrate multi-agent AI tasks with security guardrails, knowledge graphs, memory persistence, and streaming output.",
    type: "website",
    url: "https://github.com/rijuvashisht/Magneto",
  },
  twitter: {
    card: "summary_large_image",
    title: "Magneto AI",
    description: "AI Reasoning & Agent Control Plane",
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
      className={`${geistSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Fixed theme switcher - top right corner */}
        <div className="fixed top-4 right-4 z-[100]">
          <ThemeSwitcher />
        </div>
        {children}
      </body>
    </html>
  );
}
