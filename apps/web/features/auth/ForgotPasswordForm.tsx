"use client";

import { emailSchema } from "@littlesteps/shared";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { z } from "zod";

import { Alert, Button, TextField } from "@/components/ui-parent";
import { useZodForm } from "@/hooks/useZodForm";
import { describeApiError } from "@/lib/api-error-messages";
import { ROUTES } from "@/lib/routes";
import { apiClient } from "@/services/apiClient";

const schema = z.object({ email: emailSchema });

/** Asks for a reset email. The answer is the same whether or not the address has an account. */
export function ForgotPasswordForm() {
  const form = useZodForm(schema, { defaultValues: { email: "" } });
  const request = useMutation({
    mutationFn: (values: z.output<typeof schema>) =>
      apiClient.post("/auth/password-reset/request", values),
  });

  if (request.isSuccess) {
    return (
      <div className="flex flex-col gap-5">
        <Alert tone="success" title="Check your email">
          If that address has a LittleSteps account, we have sent a link to choose a new password.
          It works for 30 minutes.
        </Alert>
        <Link className="text-ui-sm underline" href={ROUTES.login}>
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <form
      noValidate
      aria-label="Forgot password"
      onSubmit={(event) => void form.handleSubmit((values) => request.mutate(values))(event)}
      className="flex flex-col gap-5"
    >
      <p className="text-fg-muted">
        Enter your email address and we will send you a link to choose a new password.
      </p>
      {request.isError ? (
        <Alert tone="danger" title={describeApiError(request.error).title}>
          {describeApiError(request.error).message}
        </Alert>
      ) : null}
      <TextField
        label="Email address"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        error={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      <Button type="submit" fullWidth loading={request.isPending}>
        Send reset link
      </Button>
      <Link className="text-ui-sm underline" href={ROUTES.login}>
        Back to log in
      </Link>
    </form>
  );
}
