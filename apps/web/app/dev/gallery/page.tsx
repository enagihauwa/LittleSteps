import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Component gallery",
  robots: { index: false, follow: false },
};

/**
 * Development-only catalogue of every UI component and state, for reviewing the design and as
 * the target of browser checks. It does not exist in production: the route returns 404 there, and
 * the gallery code is imported only inside the development branch, so the production build does
 * not contain it (scripts/check-build-output.mjs verifies this after `next build`).
 *
 * To add a component: add a section showing every variant to ChildGallery or ParentGallery. The
 * coverage test (coverage.test.ts) fails until you do, and a11y.test.tsx then checks it with axe.
 */
export default async function GalleryPage() {
  if (process.env.NODE_ENV !== "production") {
    const { GalleryView } = await import("./GalleryView");
    return <GalleryView />;
  }
  notFound();
}
