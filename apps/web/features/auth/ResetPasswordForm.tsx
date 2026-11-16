"use client";

import { passwordSchema, passwordWeakness } from "@littlesteps/shared";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { Alert, Button, PasswordField } from "@/components/ui-parent";
import { useZodForm } from "@/hooks/useZodForm";
import { describeApiError } from "@/lib/api-error-messages";
import { ROUTES } from "@/lib/routes";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

const schema = z.object({
  newPassword: passwordSchema.superRefine((value, ctx) => {
    const message = passwordWeakness(value);
    if (message) ctx.addIssue({ code: "custom", message });
  }),
});

/** The emailed link carries the token after the `#`, so it never reaches a server log. */
function takeTokenFromAddress(): string {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
  // Remove it from the address bar and history right away.
  window.history.replaceState(null, "", window.location.pathname);
  return token;
}

/** Choose a new password from an emailed link. */
export function ResetPasswordForm() {
  // undefined = not read yet; "" = no token in the address.
  const [token, setToken] = useState<string | undefined>(undefined);
  const read = useRef(false);
  useEffect(() => {
    if (read.current) return; // development double-run: the address is already cleaned
    read.current = true;
    setToken(takeTokenFromAddress());
  }, []);

  const form = useZodForm(schema, { defaultValues: { newPassword: "" } });
  const confirm = useMutation({
    mutationFn: (values: z.output<typeof schema>) =>
      apiClient.post("/auth/password-reset/confirm", { token, newPassword: values.newPassword }),
  });

  if (token === undefined) return null;

  if (confirm.isSuccess) {
    return (
      <div className="flex flex-col gap-5">
        <Alert tone="success" title="Your password has been changed">
          You can now log in with your new password.
        </Alert>
        <Link className="text-ui-sm underline" href={ROUTES.login}>
          Go to log in
        </Link>
      </div>
    );
  }

  const failure = confirm.error;
  const fieldErrors = isApiError(failure) ? failure.fieldErrors() : {};
  const linkProblem = token === "" || "token" in fieldErrors;
  if (linkProblem) {
    return (
      <div className="flex flex-col gap-5">
        <Alert tone="danger" title="This reset link does not work">
          It may have expired, been used already, or been replaced by a newer one.
        </Alert>
        <Link className="text-ui-sm underline" href={ROUTES.forgotPassword}>
          Send me a new link
        </Link>
      </div>
    );
  }

  const serverMessage = fieldErrors["newPassword"];
  return (
    <form
      noValidate
      aria-label="Choose a new password"
      onSubmit={(event) => void form.handleSubmit((values) => confirm.mutate(values))(event)}
      className="flex flex-col gap-5"
    >
      {confirm.isError && !serverMessage ? (
        <Alert tone="danger" title={describeApiError(failure).title}>
          {describeApiError(failure).message}
        </Alert>
      ) : null}
      <PasswordField
        label="New password"
        required
        autoComplete="new-password"
        error={form.formState.errors.newPassword?.message ?? serverMessage}
        {...form.register("newPassword")}
      />
      <Button type="submit" fullWidth loading={confirm.isPending}>
        Change password
      </Button>
    </form>
  );
}
