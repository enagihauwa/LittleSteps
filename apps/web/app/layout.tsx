import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "LittleSteps", template: "%s | LittleSteps" },
  description: "Play-based learning for toddlers, managed by parents.",
};

// Zoom stays enabled (accessibility): never set maximumScale or userScalable.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
