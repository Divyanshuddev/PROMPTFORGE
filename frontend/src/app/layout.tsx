import type { Metadata } from "next";

import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "PromptForge — AI Image Reverse Prompt Generator",
  description:
    "Upload reference and subject images, extract structured visual analysis, synthesize adapted prompts, and optimize for any AI image generator.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      {/* suppressHydrationWarning ignores attributes injected on body by browser extensions (e.g. ColorZilla) */}
      <body className="min-h-full bg-[#090B10] text-slate-100 font-sans" suppressHydrationWarning>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
