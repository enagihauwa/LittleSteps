"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { z } from "zod";

import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, Button, Checkbox, PasswordField, TextField } from "@/components/ui-parent";
import { useAnnounce } from "@/hooks/useAnnounce";
import { useZodForm } from "@/hooks/useZodForm";
import { describeApiError } from "@/lib/api-error-messages";
import { queryKeys } from "@/lib/query/query-keys";
import { AFTER_REGISTER_ROUTE, ROUTES } from "@/lib/routes";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

import { registerFormSchema } from "./register-schema";

const policyVersionsSchema = z.object({
  privacyNoticeVersion: z.string(),
  termsVersion: z.string(),
});
const FIELDS = ["displayName", "email", "password"] as const;

/**
 * The parent registration form. It reads the current policy versions from the API and sends them
 * with the consent tick; on success the parent is signed in and taken on.
 */
export function RegisterForm() {
  const router = useRouter();
  const announce = useAnnounce();
  const queryClient = useQueryClient();
  const alertRef = useRef<HTMLDivElement>(null);
  const form = useZodForm(registerFormSchema, {
    defaultValues: { displayName: "", email: "", password: "" },
  });
  const { errors } = form.formState;

  const policies = useQuery({
    queryKey: queryKeys.consent.current(),
    queryFn: ({ signal }) =>
      apiClient.get("/consent/current", { signal, schema: policyVersionsSchema }),
  });

  const register = useMutation({
    mutationFn: (values: z.output<typeof registerFormSchema>) =>
      apiClient.post("/auth/register", {
        email: values.email,
        password: values.password,
        displayName: values.displayName,
        consent: { ...policies.data, parentalConsent: true },
      }),
    onSuccess: () => {
      announce("Account created");
      router.push(AFTER_REGISTER_ROUTE);
    },
    onError: (error) => {
      if (isApiError(error) && error.details.length > 0) {
        const fieldErrors = error.fieldErrors();
        let placed = false;
        for (const field of FIELDS) {
          const message = fieldErrors[field];
          if (message) {
            form.setError(field, { message }, { shouldFocus: !placed });
            placed = true;
          }
        }
        if (Object.keys(fieldErrors).some((f) => f.startsWith("consent"))) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.consent.current() });
        }
        if (placed) return;
      }
      setTimeout(() => alertRef.current?.focus(), 0);
    },
  });

  if (policies.isError) {
    return (
      <ErrorState
        error={policies.error}
        onRetry={() => void policies.refetch()}
        retrying={policies.isFetching}
      />
    );
  }

  const failure = register.error;
  const policyChanged =
    isApiError(failure) && failure.details.some((d) => d.field.startsWith("consent"));
  const fieldProblem =
    isApiError(failure) &&
    Object.keys(failure.fieldErrors()).some((f) => FIELDS.some((x) => x === f));
  const duplicate = isApiError(failure) && failure.status === 409;

  return (
    <form
      noValidate
      aria-label="Create a parent account"
      onSubmit={(event) => void form.handleSubmit((values) => register.mutate(values))(event)}
      className="flex flex-col gap-5"
    >
      {register.isError && !fieldProblem ? (
        <div ref={alertRef} tabIndex={-1}>
          {duplicate ? (
            <Alert tone="danger" title="We could not create an account with those details">
              If you already have an account,{" "}
              <Link className="underline" href={ROUTES.login}>
                log in
              </Link>{" "}
              or reset your password.
            </Alert>
          ) : policyChanged ? (
            <Alert tone="hint" title="Our policies were updated">
              Please read them and tick the box again, then press Create account.
            </Alert>
          ) : (
            <Alert tone="danger" title={describeApiError(failure).title}>
              {describeApiError(failure).message}
            </Alert>
          )}
        </div>
      ) : null}

      <TextField
        label="Your name"
        required
        autoComplete="name"
        error={errors.displayName?.message}
        {...form.register("displayName")}
      />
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
        autoComplete="new-password"
        hint="At least 10 characters. A few random words make a strong password."
        error={errors.password?.message}
        {...form.register("password")}
      />
      <Checkbox
        required
        label={
          <>
            I am the parent or guardian, and I agree to the{" "}
            <Link className="underline" href={ROUTES.privacy}>
              privacy notice
            </Link>{" "}
            and the{" "}
            <Link className="underline" href={ROUTES.terms}>
              terms
            </Link>
            .
          </>
        }
        error={errors.consent?.message}
        {...form.register("consent")}
      />
      <Button type="submit" fullWidth loading={register.isPending || policies.isPending}>
        Create account
      </Button>
      <p className="text-ui-sm text-fg-muted">
        Already have an account?{" "}
        <Link className="underline" href={ROUTES.login}>
          Log in
        </Link>
      </p>
    </form>
  );
}
