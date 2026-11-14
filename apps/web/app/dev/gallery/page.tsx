import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChildGallery } from "./ChildGallery";
import { ParentGallery } from "./ParentGallery";

export const metadata: Metadata = {
  title: "Component gallery",
  robots: { index: false, follow: false },
};

/**
 * Development-only catalogue of every UI component and state, for reviewing the design and as
 * the target of browser checks. It does not exist in production: the route returns 404 there.
 * To add a component: add a section to ChildGallery (or a parent section) showing each variant.
 */
export default function GalleryPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main id="main-content" className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-ui-2xl font-bold">Component gallery</h1>
        <p className="text-ui-base text-fg-muted">
          Development only (returns 404 in production). Child components are shown inside the child
          theme, parent components inside the parent theme.
        </p>
      </header>
      <ChildGallery />
      <ParentGallery />
    </main>
  );
}
