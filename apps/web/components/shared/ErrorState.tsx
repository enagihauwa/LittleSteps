"use client";

import { BigButton } from "@/components/ui-child";
import { Alert, Button } from "@/components/ui-parent";
import { describeApiError } from "@/lib/api-error-messages";
import { isApiError } from "@/services/api-error";

/**
 * The standard "this could not load / save" message. Friendly words chosen from the error's
 * stable code (never the server's own text), announced to screen readers (role="alert"), with a
 * "Try again" button when trying again can help.
 *
 * Parent variant: a danger alert with an optional support reference.
 * Child variant: short words and one big button; no codes, no references.
 */
export function ErrorState({
  error,
  onRetry,
  retrying = false,
  variant = "parent",
}: {
  error: unknown;
  onRetry?: () => void;
  /** True while a retry is running (the button shows it and ignores taps). */
  retrying?: boolean;
  variant?: "parent" | "child";
}) {
  const description = describeApiError(error);
  const canRetry = description.retryable && onRetry !== undefined;

  if (variant === "child") {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 p-6 text-center">
        <p className="font-heading text-kid-title font-bold">Oops! Let&apos;s try again</p>
        {canRetry ? (
          <BigButton onClick={retrying ? undefined : onRetry}>Try again</BigButton>
        ) : null}
      </div>
    );
  }

  const reference = isApiError(error) ? error.requestId : undefined;
  return (
    <Alert tone="danger" title={description.title}>
      <p>{description.message}</p>
      {reference ? (
        <p className="mt-1 text-ui-sm">
          If this keeps happening, tell us this reference:{" "}
          <span className="font-mono">{reference}</span>
        </p>
      ) : null}
      {canRetry ? (
        <div className="pt-3">
          <Button variant="secondary" loading={retrying} onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </Alert>
  );
}
