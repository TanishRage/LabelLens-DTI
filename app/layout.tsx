import type { Metadata } from "next";
import { AppStateProvider } from "@/lib/app-state";
import "./globals.css";

export const metadata: Metadata = {
  title: "LabelLens — Understand what’s in your food",
  description: "A clearer way to understand packaged food labels. Scan, learn, and make choices that feel right for you.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body><AppStateProvider>{children}</AppStateProvider></body>
    </html>
  );
}
