import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { AnnouncerProvider } from "@/components/shared/Announcer";
import { MotionProvider } from "@/components/shared/MotionProvider";
import { SkipLink } from "@/components/shared/SkipLink";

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
      <body>
        <MotionProvider>
          <AnnouncerProvider>
            <SkipLink />
            {children}
          </AnnouncerProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
