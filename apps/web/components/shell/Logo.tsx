import Link from "next/link";

import { ROUTES } from "@/lib/routes";

import { FeetMark } from "./icons";

/** The product name as a link home. Used in the marketing, auth and parent headers. */
export function Logo() {
  return (
    <Link
      href={ROUTES.home}
      className="inline-flex min-h-touch-parent items-center gap-2 font-heading text-ui-lg font-bold text-fg"
    >
      <FeetMark />
      LittleSteps
    </Link>
  );
}
