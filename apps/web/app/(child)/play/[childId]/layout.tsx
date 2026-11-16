import type { ReactNode } from "react";

import { ActiveChildProvider } from "@/features/children/ActiveChildProvider";

export default function ActiveChildLayout({ children }: { children: ReactNode }) {
  return <ActiveChildProvider>{children}</ActiveChildProvider>;
}
