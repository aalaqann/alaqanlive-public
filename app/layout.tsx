import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "ALaqanLIVE",
  description: "AI-биржа социальных задач Sun Proactive"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen text-slate-900">
        <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>
      </body>
    </html>
  );
}

