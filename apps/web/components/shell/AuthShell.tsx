import type { ReactNode } from "react";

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
      <div className="flex-1">{children}</div>
    </div>
  );
}
