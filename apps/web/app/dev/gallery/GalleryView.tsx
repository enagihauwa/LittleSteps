import { ChildGallery } from "./ChildGallery";
import { ParentGallery } from "./ParentGallery";

/** The gallery page content. Loaded only in development (see page.tsx). */
export function GalleryView() {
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
