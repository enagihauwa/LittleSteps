"use client";

import {
  breakReminderMinutesSchema,
  displayNameSchema,
  passwordSchema,
  passwordWeakness,
} from "@littlesteps/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { z } from "zod";

import { QueryBoundary } from "@/components/shared/QueryBoundary";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Dialog,
  PasswordField,
  TextField,
} from "@/components/ui-parent";
import { useLogout } from "@/features/auth/useLogout";
import { type Parent, useParent } from "@/features/auth/useParent";
import { DownloadDataDialog } from "@/features/privacy/DownloadDataDialog";
import { useMotionPreference } from "@/hooks/useMotionPreference";
import { useZodForm } from "@/hooks/useZodForm";
import { describeApiError } from "@/lib/api-error-messages";
import { queryKeys } from "@/lib/query/query-keys";
import { ROUTES } from "@/lib/routes";
import { today } from "@/lib/save-file";
import { isApiError } from "@/services/api-error";
import { apiClient } from "@/services/apiClient";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <section aria-label={title} className="flex flex-col gap-4">
        <h2 className="font-heading text-ui-lg font-bold">{title}</h2>
        {children}
      </section>
    </Card>
  );
}

function failureAlert(error: unknown) {
  const text = describeApiError(error);
  return (
    <Alert tone="danger" title={text.title}>
      {text.message}
    </Alert>
  );
}

const isWrongPassword = (error: unknown) =>
  isApiError(error) && error.code === "INVALID_CREDENTIALS";

// --- profile: display name and break reminder ---------------------------------------------------

const profileSchema = z.object({
  displayName: displayNameSchema,
  // An empty box means "no reminder".
  breakReminderMinutes: z.preprocess(
    (value) => (value === "" || value === undefined || value === null ? null : Number(value)),
    breakReminderMinutesSchema,
  ),
});

function ProfileForm({ parent }: { parent: Parent }) {
  const queryClient = useQueryClient();
  const form = useZodForm(profileSchema, {
    defaultValues: {
      displayName: parent.displayName,
      breakReminderMinutes: parent.breakReminderMinutes ?? "",
    } as never,
  });
  const save = useMutation({
    mutationFn: (values: z.output<typeof profileSchema>) => apiClient.patch("/me", values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me() }),
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      aria-label="Profile"
      onSubmit={(event) => void form.handleSubmit((values) => save.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {save.isSuccess ? (
        <Alert tone="success" title="Saved">
          Your details have been updated.
        </Alert>
      ) : null}
      {save.isError ? failureAlert(save.error) : null}
      <TextField
        label="Your name"
        required
        autoComplete="name"
        error={errors.displayName?.message}
        {...form.register("displayName")}
      />
      <TextField
        label="Break reminder (minutes)"
        type="number"
        inputMode="numeric"
        hint="A calm reminder to take a break after this many minutes. Leave empty for none."
        error={errors.breakReminderMinutes?.message}
        {...form.register("breakReminderMinutes")}
      />
      <Button type="submit" loading={save.isPending}>
        Save
      </Button>
    </form>
  );
}

// --- change password ----------------------------------------------------------------------------

const passwordFormSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: passwordSchema.superRefine((value, ctx) => {
    const message = passwordWeakness(value);
    if (message) ctx.addIssue({ code: "custom", message });
  }),
});

function ChangePasswordForm() {
  const form = useZodForm(passwordFormSchema, {
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const change = useMutation({
    mutationFn: (values: z.output<typeof passwordFormSchema>) =>
      apiClient.post("/me/change-password", values),
    onSuccess: () => form.reset(),
  });
  const { errors } = form.formState;
  const wrong = isWrongPassword(change.error);
  const serverNew = isApiError(change.error)
    ? change.error.fieldErrors()["newPassword"]
    : undefined;

  return (
    <form
      noValidate
      aria-label="Change password"
      onSubmit={(event) => void form.handleSubmit((values) => change.mutate(values))(event)}
      className="flex flex-col gap-4"
    >
      {change.isSuccess ? (
        <Alert tone="success" title="Password changed">
          Other devices have been signed out.
        </Alert>
      ) : null}
      {change.isError && !wrong && !serverNew ? failureAlert(change.error) : null}
      <PasswordField
        label="Current password"
        required
        autoComplete="current-password"
        error={errors.currentPassword?.message ?? (wrong ? "Incorrect password" : undefined)}
        {...form.register("currentPassword")}
      />
      <PasswordField
        label="New password"
        required
        autoComplete="new-password"
        error={errors.newPassword?.message ?? serverNew}
        {...form.register("newPassword")}
      />
      <Button type="submit" loading={change.isPending}>
        Change password
      </Button>
    </form>
  );
}

// --- calm mode ----------------------------------------------------------------------------------

function CalmModeToggle() {
  const { calmMode, setCalmMode } = useMotionPreference();
  return (
    <Checkbox
      label="Calm mode: reduce movement"
      hint="Turns off most animation in the app on this device."
      checked={calmMode}
      onChange={(event) => setCalmMode(event.target.checked)}
    />
  );
}

// --- download your data -------------------------------------------------------------------------

function DownloadData() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="text-fg-muted">
        Save a copy of everything we keep about you and your children as a file: your details, what
        you agreed to, and each child&apos;s profile, progress and badges.
      </p>
      <div>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Download my data
        </Button>
      </div>
      <DownloadDataDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Download your data"
        description="Enter your password to confirm it is you."
        path="/me/export"
        filename={() => `littlesteps-data-${today()}.json`}
      />
    </>
  );
}

// --- delete account -----------------------------------------------------------------------------

function DeleteAccount() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const remove = useMutation({
    mutationFn: () => apiClient.request("DELETE", "/me", { body: { password } }),
    onSuccess: () => {
      queryClient.clear();
      window.location.assign(ROUTES.goodbye);
    },
  });
  const wrong = isWrongPassword(remove.error);

  return (
    <>
      <p className="text-fg-muted">
        This permanently erases your account, your children&apos;s profiles and all their progress.
      </p>
      <div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          Delete my account
        </Button>
      </div>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setPassword("");
          remove.reset();
        }}
        title="Delete your account?"
        description="This cannot be undone. Enter your password to confirm."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              disabled={password.length === 0}
              onClick={() => remove.mutate()}
            >
              Delete everything
            </Button>
          </>
        }
      >
        {remove.isError && !wrong ? failureAlert(remove.error) : null}
        <PasswordField
          label="Your password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={wrong ? "Incorrect password" : undefined}
        />
      </Dialog>
    </>
  );
}

// --- the page -----------------------------------------------------------------------------------

export function SettingsPage() {
  const query = useParent();
  const logout = useLogout();
  return (
    <QueryBoundary query={query}>
      {(parent) => (
        <div className="flex flex-col gap-5">
          <Section title="Your details">
            <ProfileForm parent={parent} />
          </Section>
          <Section title="Password">
            <ChangePasswordForm />
          </Section>
          <Section title="Display">
            <CalmModeToggle />
          </Section>
          <Section title="Sign out">
            <div>
              <Button variant="secondary" onClick={() => void logout()}>
                Sign out
              </Button>
            </div>
          </Section>
          <Section title="Your data">
            <DownloadData />
          </Section>
          <Section title="Delete account">
            <DeleteAccount />
          </Section>
        </div>
      )}
    </QueryBoundary>
  );
}
