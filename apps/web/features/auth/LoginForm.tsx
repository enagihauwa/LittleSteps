"use client";

import { emailSchema } from "@littlesteps/shared";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { LoadingState } from "@/components/shared/LoadingState";
import { Alert, Button, PasswordField, TextField } from "@/components/ui-parent";
import { useZodForm } from "@/hooks/useZodForm";
import { describeApiError } from "@/lib/api-error-messages";
import { ROUTES } from "@/lib/routes";
import { safeReturnTo } from "@/lib/session";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

/**
 * The parent login form. When someone arrives from a protected page (`returnTo`), it first tries
 * a silent session refresh: the 15-minute access cookie may simply have expired while the 30-day
 * refresh cookie is still good, and then no typing is needed.
 */
export function LoginForm() {
  const router = useRouter();
  const returnTo = useSearchParams().get("returnTo");
  const destination = safeReturnTo(returnTo);
  const alertRef = useRef<HTMLDivElement>(null);
  const [checking, setChecking] = useState(returnTo !== null);
  const form = useZodForm(loginFormSchema, { defaultValues: { email: "", password: "" } });
  const { errors } = form.formState;

  // Renew at most once per visit: a refresh token can be used only once, so a second request with
  // the same cookie (React's development double-run, or a second tab) would end the session.
  const refreshStarted = useRef(false);
  useEffect(() => {
    if (returnTo === null || refreshStarted.current) return;
    refreshStarted.current = true;
    const safetyTimer = setTimeout(() => setChecking(false), 3000);
    apiClient
      .post("/auth/refresh", undefined, { timeoutMs: 3000 })
      .then(() => router.replace(destination))
      .catch(() => setChecking(false))
      .finally(() => clearTimeout(safetyTimer));
    return () => clearTimeout(safetyTimer);
  }, [returnTo, destination, router]);

  const login = useMutation({
    mutationFn: (values: z.output<typeof loginFormSchema>) => apiClient.post("/auth/login", values),
    onSuccess: () => router.push(destination),
    onError: () => setTimeout(() => alertRef.current?.focus(), 0),
  });

  if (checking) return <LoadingState label="Checking your session" />;

  const failure = login.error;
  const wrongCredentials = isApiError(failure) && failure.code === "INVALID_CREDENTIALS";

  return (
    <form
      noValidate
      aria-label="Log in"
      onSubmit={(event) => void form.handleSubmit((values) => login.mutate(values))(event)}
      className="flex flex-col gap-5"
    >
      {login.isError ? (
        <div ref={alertRef} tabIndex={-1}>
          <Alert
            tone="danger"
            title={
              wrongCredentials ? "Incorrect email or password" : describeApiError(failure).title
            }
          >
            {wrongCredentials ? "Check them and try again." : describeApiError(failure).message}
          </Alert>
        </div>
      ) : null}
      <TextField
        label="Email address"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...form.register("email")}
      />
      <PasswordField
        label="Password"
        required
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register("password")}
      />
      <Button type="submit" fullWidth loading={login.isPending}>
        Log in
      </Button>
      <p className="text-ui-sm text-fg-muted">
        <Link className="underline" href={ROUTES.forgotPassword}>
          Forgot your password?
        </Link>
      </p>
      <p className="text-ui-sm text-fg-muted">
        New here?{" "}
        <Link className="underline" href={ROUTES.register}>
          Create a parent account
        </Link>
      </p>
    </form>
  );
}
