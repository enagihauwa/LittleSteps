import type { ReactNode } from "react";

/** "16 November 2026" from a policy version such as "2026-11-16". */
export function versionDate(version: string): string {
  const [year, month, day] = version.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month! - 1, day)));
}

/** A titled block of a legal page. Headings are h2 under the page's single h1. */
export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-ui-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Plain-language page frame (the route wraps it in `<main id="main-content">`): one h1, the version and its date, then the sections. */
export function LegalDocument({
  title,
  version,
  intro,
  children,
}: {
  title: string;
  version: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <div className="flex flex-col gap-8 rounded-xl border-4 border-rainbow-yellow bg-surface p-6 shadow-card md:p-10">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-kid-heading font-bold">{title}</h1>
          <p className="text-fg-muted" data-version={version}>
            {`Version ${version}, dated ${versionDate(version)}.`}
          </p>
          <p className="text-ui-lg">{intro}</p>
        </header>
        <div className="flex flex-col gap-8 text-ui-base [&_a]:underline [&_li]:ml-1 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6">
          {children}
        </div>
      </div>
    </div>
  );
}
