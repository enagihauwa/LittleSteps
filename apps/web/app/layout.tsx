import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { AnnouncerProvider } from "@/components/shared/Announcer";
import { AudioProvider } from "@/components/shared/AudioProvider";
import { MotionProvider } from "@/components/shared/MotionProvider";
import { QueryProvider } from "@/components/shared/QueryProvider";
import { SkipLink } from "@/components/shared/SkipLink";

// Every page is rendered per request: the Content Security Policy carries a fresh nonce for each
// response (see proxy.ts), and a page built ahead of time would have scripts without it.
export const dynamic = "force-dynamic";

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
        <QueryProvider>
          <MotionProvider>
            <AnnouncerProvider>
              <AudioProvider>
                <SkipLink />
                {children}
              </AudioProvider>
            </AnnouncerProvider>
          </MotionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
