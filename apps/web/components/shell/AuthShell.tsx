import type { ReactNode } from "react";

import { Mascot } from "@/components/ui-child";

import { Logo } from "./Logo";

/** Frame for register, log in and password reset: just the logo and a centred column. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-4 py-2">
        <div className="mx-auto w-full max-w-md">
          <Logo />
        </div>
      </header>
      <div aria-hidden="true" className="flex justify-center pt-2">
        <Mascot expression="happy" size="md" />
      </div>
      <div className="flex-1 px-4 pb-10 [&>main]:my-4 [&>main]:rounded-xl [&>main]:border-4 [&>main]:border-rainbow-yellow [&>main]:bg-surface [&>main]:p-6! [&>main]:shadow-card">
        {children}
      </div>
    </div>
  );
}
