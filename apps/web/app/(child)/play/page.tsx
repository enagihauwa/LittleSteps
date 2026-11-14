import type { Metadata } from "next";

export const metadata: Metadata = { title: "Play" };

/** Placeholder so the child shell has a page. The real child home is TKT-042. */
export default function PlayPage() {
  return (
    <main id="main-content" className="flex flex-col items-center gap-4 p-6 text-center">
      <h1 className="font-heading text-kid-heading font-bold">Let&apos;s play!</h1>
      <p className="text-kid-body">Games are coming soon.</p>
    </main>
  );
}
