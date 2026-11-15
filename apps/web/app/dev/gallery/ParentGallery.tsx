"use client";

import { AGE_GROUP_LABELS, AGE_GROUPS, AVATAR_KEYS, childInputSchema } from "@littlesteps/shared";
import { type ReactNode, useState } from "react";
import { z } from "zod";

import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  type Column,
  DataTable,
  Dialog,
  EmptyState,
  PasswordField,
  Select,
  Skeleton,
  SkeletonGroup,
  Tabs,
  TextField,
} from "@/components/ui-parent";
import { useZodForm } from "@/hooks/useZodForm";

import { DataStatesDemo } from "./DataStatesDemo";

/** The real child-profile rules from the shared package, plus a consent box for the demo. */
const addChildForm = childInputSchema.extend({
  confirmed: z.literal(true, { error: "Please confirm you are this child's parent or guardian" }),
});

const AGE_OPTIONS = AGE_GROUPS.map((value) => ({ value, label: AGE_GROUP_LABELS[value] }));
const AVATAR_OPTIONS = AVATAR_KEYS.map((value) => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));

interface ProgressRow {
  id: string;
  lesson: string;
  category: string;
  stars: number;
  status: "Completed" | "In progress";
}

const ROWS: ProgressRow[] = [
  { id: "1", lesson: "Letters A to C", category: "Alphabet", stars: 3, status: "Completed" },
  { id: "2", lesson: "Numbers 1 to 5", category: "Numbers", stars: 2, status: "In progress" },
  { id: "3", lesson: "Farm animals", category: "Animals", stars: 3, status: "Completed" },
];

const COLUMNS: Column<ProgressRow>[] = [
  { id: "lesson", header: "Lesson", cell: (r) => r.lesson, rowHeader: true },
  { id: "category", header: "Category", cell: (r) => r.category },
  { id: "stars", header: "Stars", cell: (r) => `${r.stars} of 3`, align: "right" },
  {
    id: "status",
    header: "Status",
    cell: (r) => <Badge tone={r.status === "Completed" ? "success" : "hint"}>{r.status}</Badge>,
  },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-ui-xl font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function AddChildDemo() {
  const form = useZodForm(addChildForm);
  const [saved, setSaved] = useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (values) => {
        await new Promise((resolve) => setTimeout(resolve, 600)); // pretend to save
        setSaved(values.nickname);
        form.reset();
      })}
      className="flex max-w-md flex-col gap-4"
    >
      <TextField
        label="Nickname"
        hint="Just a first name or a pet name. Please don't use a full legal name."
        required
        autoComplete="off"
        error={errors.nickname?.message}
        {...form.register("nickname")}
      />
      <Select
        label="Age group"
        placeholder="Choose an age group"
        options={AGE_OPTIONS}
        required
        error={errors.ageGroup?.message}
        {...form.register("ageGroup")}
      />
      <Select
        label="Avatar"
        placeholder="Choose an avatar"
        options={AVATAR_OPTIONS}
        required
        error={errors.avatarKey?.message}
        {...form.register("avatarKey")}
      />
      <Checkbox
        label="I am this child's parent or guardian"
        required
        error={errors.confirmed?.message}
        {...form.register("confirmed")}
      />
      <div>
        <Button type="submit" loading={isSubmitting}>
          Add child
        </Button>
      </div>
      {saved ? (
        <Alert tone="success" title="Child added (demo)">
          {saved} was validated and pretend-saved. Nothing is stored; this is a gallery demo.
        </Alert>
      ) : null}
    </form>
  );
}

/** Parent components, shown on the calm parent theme exactly as a parent would meet them. */
export function ParentGallery() {
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [deleted, setDeleted] = useState(false);

  return (
    <div
      data-theme="parent"
      className="flex flex-col gap-10 rounded-card bg-page p-6 text-fg shadow-card"
    >
      <h2 className="font-heading text-ui-2xl font-bold">Parent components</h2>

      <Section title="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="ghost">Ghost link</Button>
          <Button disabled>Disabled</Button>
          <Button
            loading={loading}
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          >
            {loading ? "Saving…" : "Click to load"}
          </Button>
        </div>
        <p className="text-fg-muted">
          Links that look like buttons (they go somewhere, so they are real links):
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/dev/gallery#link-primary">Primary link</ButtonLink>
          <ButtonLink href="/dev/gallery#link-secondary" variant="secondary">
            Secondary link
          </ButtonLink>
          <ButtonLink href="/dev/gallery#link-danger" variant="danger">
            Danger link
          </ButtonLink>
          <ButtonLink href="/dev/gallery#link-ghost" variant="ghost">
            Ghost link
          </ButtonLink>
        </div>
      </Section>

      <Section title="Alert and Badge">
        <Alert tone="success" title="Saved">
          Your changes were saved.
        </Alert>
        <Alert tone="hint">Tip: you can add up to six children to one account.</Alert>
        <Alert tone="danger" title="Could not sign in">
          Check your email and password and try again.
        </Alert>
        {dismissed ? null : (
          <Alert tone="hint" onDismiss={() => setDismissed(true)}>
            This message can be dismissed.
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="success">Completed</Badge>
          <Badge tone="hint">In progress</Badge>
          <Badge tone="danger">Needs attention</Badge>
        </div>
      </Section>

      <Section title="Form fields (react-hook-form + zod, shared child-profile rules)">
        <Card title="Add a child" headingLevel={4}>
          <AddChildDemo />
        </Card>
        <Card title="Password field" headingLevel={4}>
          <div className="max-w-md">
            <PasswordField
              label="Password"
              hint="At least 10 characters."
              autoComplete="new-password"
              required
            />
          </div>
        </Card>
      </Section>

      <Section title="Dialog">
        <div>
          <Button variant="danger" onClick={() => setDialogOpen(true)}>
            Delete profile…
          </Button>
          {deleted ? (
            <p className="mt-3" role="status">
              Profile deleted (demo).
            </p>
          ) : null}
        </div>
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Delete Ada's profile?"
          description="This permanently removes all of Ada's progress and rewards. It cannot be undone."
          footer={
            <>
              <Button variant="secondary" autoFocus onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setDialogOpen(false);
                  setDeleted(true);
                }}
              >
                Delete
              </Button>
            </>
          }
        />
      </Section>

      <Section title="Tabs">
        <Tabs
          label="Child progress sections"
          tabs={[
            {
              id: "summary",
              label: "Summary",
              content: <p>Stars, lessons and rewards at a glance.</p>,
            },
            { id: "history", label: "History", content: <p>Recent activity, newest first.</p> },
            {
              id: "practice",
              label: "Practice ideas",
              content: <p>Gentle suggestions for more practice.</p>,
            },
          ]}
        />
      </Section>

      <Section title="DataTable">
        <DataTable caption="Lessons played" columns={COLUMNS} rows={ROWS} getRowKey={(r) => r.id} />
        <DataTable
          caption="Rewards earned"
          columns={COLUMNS}
          rows={[]}
          getRowKey={(r) => r.id}
          emptyMessage="No rewards yet. They appear here when your child earns them."
        />
      </Section>

      <Section title="EmptyState and Skeleton">
        <EmptyState
          icon="🧒"
          title="No children yet"
          description="Add a child to start learning together."
          action={<Button>Add a child</Button>}
          headingLevel={4}
        />
        <SkeletonGroup label="Loading progress">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-24 w-full" />
        </SkeletonGroup>
      </Section>

      <Section title="API client, loading and error states">
        <DataStatesDemo />
      </Section>
    </div>
  );
}
