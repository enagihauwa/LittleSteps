"use client";

import { AGE_GROUP_LABELS, AGE_GROUPS, AVATAR_KEYS, childInputSchema } from "@littlesteps/shared";
import type { z } from "zod";

import { Alert, Button, Dialog, Select, TextField } from "@/components/ui-parent";
import { FieldError } from "@/components/ui-parent/Field";
import { useZodForm } from "@/hooks/useZodForm";
import { describeApiError } from "@/lib/api-error-messages";
import { isApiError } from "@/services/api-error";

import { Avatar } from "./Avatar";
import { type Child, useSaveChild } from "./useChildren";

type Values = z.input<typeof childInputSchema>;

const AGE_OPTIONS = AGE_GROUPS.map((value) => ({ value, label: AGE_GROUP_LABELS[value] }));
const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Add a child (no `child`) or change one. The avatar picker is a radio group: arrow keys work. */
export function ChildFormDialog({
  open,
  child,
  onClose,
}: {
  open: boolean;
  child?: Child;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={child ? "Edit profile" : "Add a child"}>
      <ChildForm child={child} onDone={onClose} />
    </Dialog>
  );
}

function ChildForm({ child, onDone }: { child: Child | undefined; onDone: () => void }) {
  const save = useSaveChild(child?.id);
  const form = useZodForm(childInputSchema, {
    defaultValues: {
      nickname: child?.nickname ?? "",
      ageGroup: child?.ageGroup ?? ("" as Values["ageGroup"]),
      avatarKey: child?.avatarKey ?? ("" as Values["avatarKey"]),
    },
  });
  const { errors } = form.formState;
  const failure = save.error;
  const nicknameTaken = isApiError(failure) && failure.code === "CONFLICT";

  return (
    <form
      noValidate
      aria-label={child ? "Edit profile" : "Add a child"}
      onSubmit={(event) =>
        void form.handleSubmit((values) => save.mutate(values, { onSuccess: onDone }))(event)
      }
      className="flex flex-col gap-4"
    >
      {save.isError && !nicknameTaken ? (
        <Alert tone="danger" title={describeApiError(failure).title}>
          {describeApiError(failure).message}
        </Alert>
      ) : null}
      <TextField
        label="Nickname"
        required
        autoComplete="off"
        hint="Only a nickname, never a full name."
        error={
          errors.nickname?.message ??
          (nicknameTaken ? "You already have a child with this nickname" : undefined)
        }
        {...form.register("nickname")}
      />
      <Select
        label="Age"
        required
        placeholder="Choose an age group"
        options={AGE_OPTIONS}
        error={errors.ageGroup?.message}
        {...form.register("ageGroup")}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="font-semibold">Avatar</legend>
        <div className="flex flex-wrap gap-2">
          {AVATAR_KEYS.map((key) => (
            <label key={key} className="cursor-pointer">
              <input
                type="radio"
                value={key}
                className="peer sr-only"
                {...form.register("avatarKey")}
              />
              <span className="flex flex-col items-center rounded-control border-2 border-transparent p-1 text-ui-sm peer-checked:border-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                <Avatar avatarKey={key} size={52} />
                <span>{capitalise(key)}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.avatarKey ? (
          <FieldError id="avatar-error">{errors.avatarKey.message}</FieldError>
        ) : null}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {child ? "Save" : "Add child"}
        </Button>
      </div>
    </form>
  );
}
