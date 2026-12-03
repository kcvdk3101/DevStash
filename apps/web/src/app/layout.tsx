import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevStash — Developer Snippet & Runbook Manager",
  description: "Save reusable code snippets, CLI commands, and debugging runbooks.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
