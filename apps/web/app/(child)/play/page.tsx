import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: "Play" };

/**
 * There is no child picker inside child mode: a child is chosen by a parent on the children page,
 * which opens that child's own home (/play/[childId]). Anyone arriving here without a child is
 * sent there.
 */
export default function PlayPage() {
  redirect(ROUTES.children);
}
