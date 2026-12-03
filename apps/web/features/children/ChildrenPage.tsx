"use client";

import { AGE_GROUP_LABELS, LIMITS } from "@littlesteps/shared";
import { useState } from "react";

import { QueryBoundary } from "@/components/shared/QueryBoundary";
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  Dialog,
  EmptyState,
  PasswordField,
} from "@/components/ui-parent";
import { describeApiError } from "@/lib/api-error-messages";
import { childHome } from "@/lib/routes";
import { fileSafe, today } from "@/lib/save-file";
import { isApiError } from "@/services/api-error";

import { DownloadDataDialog } from "../privacy/DownloadDataDialog";
import { Avatar } from "./Avatar";
import { ChildFormDialog } from "./ChildFormDialog";
import { type Child, useChildren, useDeleteChild } from "./useChildren";

function DeleteChildDialog({ child, onClose }: { child: Child; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const remove = useDeleteChild(child.id);
  const wrong = isApiError(remove.error) && remove.error.code === "INVALID_CREDENTIALS";
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Delete ${child.nickname}?`}
      description="This erases their profile and all their progress. It cannot be undone. Enter your password to confirm."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            disabled={password.length === 0}
            onClick={() => remove.mutate(password, { onSuccess: onClose })}
          >
            Delete profile
          </Button>
        </>
      }
    >
      {remove.isError && !wrong ? (
        <Alert tone="danger" title={describeApiError(remove.error).title}>
          {describeApiError(remove.error).message}
        </Alert>
      ) : null}
      <PasswordField
        label="Your password"
        required
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={wrong ? "Incorrect password" : undefined}
      />
    </Dialog>
  );
}

function ChildCard({
  child,
  onEdit,
  onDownload,
  onDelete,
}: {
  child: Child;
  onEdit: () => void;
  onDownload: () => void;
  onDelete: () => void;
}) {
  return (
    <li>
      <Card>
        <div className="flex flex-col items-center gap-3 text-center">
          <Avatar avatarKey={child.avatarKey} size={88} />
          <div>
            <p className="font-heading text-ui-lg font-bold">{child.nickname}</p>
            <p className="text-fg-muted">{AGE_GROUP_LABELS[child.ageGroup]}</p>
          </div>
          <ButtonLink href={childHome(child.id)} className="w-full">
            Start playing
          </ButtonLink>
          <div className="grid w-full grid-cols-2 gap-2 border-t-2 border-border pt-3">
            <Button
              variant="secondary"
              className="col-span-2 w-full"
              onClick={onDownload}
              aria-label={`Download data for ${child.nickname}`}
            >
              Download data
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              onClick={onEdit}
              aria-label={`Edit ${child.nickname}`}
            >
              Edit
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              onClick={onDelete}
              aria-label={`Delete ${child.nickname}`}
            >
              Delete
            </Button>
          </div>
        </div>
      </Card>
    </li>
  );
}

/** The parent's children: cards, add/edit dialog, delete with password, and the first-time prompt. */
export function ChildrenPage() {
  const query = useChildren();
  const [editing, setEditing] = useState<Child | "new" | null>(null);
  const [deleting, setDeleting] = useState<Child | null>(null);
  const [downloading, setDownloading] = useState<Child | null>(null);

  return (
    <>
      <QueryBoundary query={query}>
        {(children) => {
          const full = children.length >= LIMITS.MAX_CHILDREN_PER_PARENT;
          if (children.length === 0) {
            return (
              <EmptyState
                icon="👋"
                title="Add your first child"
                description="Create a profile with a nickname, an age and an avatar. Then they can start playing."
                action={<Button onClick={() => setEditing("new")}>Add a child</Button>}
              />
            );
          }
          return (
            <div className="flex flex-col gap-5">
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {children.map((child) => (
                  <ChildCard
                    key={child.id}
                    child={child}
                    onEdit={() => setEditing(child)}
                    onDownload={() => setDownloading(child)}
                    onDelete={() => setDeleting(child)}
                  />
                ))}
              </ul>
              <div className="flex flex-col items-start gap-2">
                <Button onClick={() => setEditing("new")} disabled={full}>
                  Add a child
                </Button>
                {full ? (
                  <p className="text-fg-muted">
                    You can have up to {LIMITS.MAX_CHILDREN_PER_PARENT} profiles. Delete one to add
                    another.
                  </p>
                ) : null}
              </div>
            </div>
          );
        }}
      </QueryBoundary>
      <ChildFormDialog
        open={editing !== null}
        child={editing === "new" || editing === null ? undefined : editing}
        onClose={() => setEditing(null)}
      />
      {downloading ? (
        <DownloadDataDialog
          open
          onClose={() => setDownloading(null)}
          title={`Download ${downloading.nickname}'s data`}
          description="Enter your password to confirm it is you."
          path={`/children/${encodeURIComponent(downloading.id)}/export`}
          filename={() => `littlesteps-${fileSafe(downloading.nickname)}-${today()}.json`}
        />
      ) : null}
      {deleting ? <DeleteChildDialog child={deleting} onClose={() => setDeleting(null)} /> : null}
    </>
  );
}
