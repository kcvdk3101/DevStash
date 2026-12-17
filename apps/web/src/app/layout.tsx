import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { QueryProvider } from "@/components/QueryProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-inter",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "DevStash — Developer Snippet & Runbook Manager",
  description: "Save reusable code snippets, CLI commands, and debugging runbooks.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-body antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
