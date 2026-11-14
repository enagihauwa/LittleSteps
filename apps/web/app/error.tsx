"use client";

import { StatusMessage } from "@/components/shell/StatusMessage";
import { Button, ButtonLink } from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

/**
 * Shown when a page fails unexpectedly (parent, auth and public pages; child mode has its
 * own). Technical details are deliberately not shown.
 */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div data-theme="parent" className="min-h-dvh bg-page font-body text-fg">
      <StatusMessage
        title="Something went wrong"
        actions={
          <>
            <Button onClick={reset}>Try again</Button>
            <ButtonLink href={ROUTES.home} variant="secondary">
              Go to the home page
            </ButtonLink>
          </>
        }
      >
        That did not work, but it is not your fault. Please try again.
      </StatusMessage>
    </div>
  );
}
