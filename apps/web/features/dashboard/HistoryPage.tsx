"use client";

import Link from "next/link";
import { useState } from "react";

import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { Button, type Column, DataTable, EmptyState, Skeleton } from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

import { type Child, useChildren } from "../children/useChildren";
import { type HistoryItem, useHistory } from "./dashboardData";
import { dateOf } from "./format";

const PAGE_SIZE = 10;

const TYPE_WORDS: Record<string, string> = {
  FLASHCARD: "Flashcard",
  MULTIPLE_CHOICE: "Choose the answer",
  PICTURE_RECOGNITION: "Picture game",
  MATCHING: "Matching",
  MEMORY: "Memory",
  PUZZLE: "Puzzle",
  SORTING: "Sorting",
  COUNTING: "Counting",
};

const starsText = (n: number) => `${n} of 3 stars`;
const helpText = (i: HistoryItem) =>
  `${i.hintsUsed} ${i.hintsUsed === 1 ? "hint" : "hints"}, ${i.retries} second ${i.retries === 1 ? "try" : "tries"}`;

const COLUMNS: Column<HistoryItem>[] = [
  { id: "date", header: "Date", cell: (i) => dateOf(i.completedAt) },
  { id: "activity", header: "Activity", rowHeader: true, cell: (i) => i.activity.title },
  { id: "lesson", header: "Lesson", cell: (i) => `${i.lessonTitle} (${i.categoryTitle})` },
  { id: "type", header: "Type", cell: (i) => TYPE_WORDS[i.activity.type] ?? "Activity" },
  { id: "stars", header: "Stars", cell: (i) => starsText(i.stars) },
  { id: "help", header: "Help used", cell: helpText },
];

function HistoryList({ child }: { child: Child }) {
  const [page, setPage] = useState(1);
  const history = useHistory(child.id, page, PAGE_SIZE);
  return (
    <QueryBoundary
      query={history}
      isEmpty={(d) => d.total === 0}
      loading={<Skeleton className="h-64" />}
      empty={
        <EmptyState
          icon="🌱"
          title={`${child.nickname} has not finished any activities yet`}
          description="Finished activities will be listed here, newest first."
        />
      }
    >
      {(data) => {
        const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
        return (
          <div className="flex flex-col gap-4">
            <p className="text-fg-muted" data-total>
              {`${data.total} finished ${data.total === 1 ? "activity" : "activities"}, newest first.`}
            </p>
            <div className="hidden md:block">
              <DataTable
                caption={`Finished activities for ${child.nickname}`}
                hideCaption
                columns={COLUMNS}
                rows={data.items}
                getRowKey={(i) => i.attemptId}
              />
            </div>
            <ul
              aria-label={`Finished activities for ${child.nickname}, as a list`}
              className="flex flex-col gap-3 md:hidden"
            >
              {data.items.map((i) => (
                <li
                  key={i.attemptId}
                  className="flex flex-col gap-1 rounded-card border-2 border-border bg-surface p-4"
                >
                  <span className="font-semibold">{i.activity.title}</span>
                  <span className="text-fg-muted">{`${i.lessonTitle} (${i.categoryTitle})`}</span>
                  <span>{`${starsText(i.stars)}. ${helpText(i)}.`}</span>
                  <span className="text-ui-sm text-fg-muted">{dateOf(i.completedAt)}</span>
                </li>
              ))}
            </ul>
            <nav aria-label="Pages" className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous page
              </Button>
              <span aria-live="polite">{`Page ${data.page} of ${pages}`}</span>
              <Button
                variant="secondary"
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
              >
                Next page
              </Button>
            </nav>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

/** A child's finished activities, newest first, paginated (TKT-068). Parent theme. */
export function HistoryPage({ childId }: { childId: string }) {
  const children = useChildren();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
      <Link
        href={ROUTES.dashboard}
        className="min-h-touch-parent text-ui-base font-semibold underline"
      >
        Back to the dashboard
      </Link>
      <QueryBoundary query={children}>
        {(list) => {
          const child = list.find((c) => c.id === childId);
          return child ? (
            <>
              <h1 className="font-heading text-ui-xl font-bold">{`Activity history for ${child.nickname}`}</h1>
              <HistoryList child={child} />
            </>
          ) : (
            <EmptyState
              icon="🔎"
              title="We could not find that child"
              description="They may have been removed. Go back to the dashboard to pick a child."
            />
          );
        }}
      </QueryBoundary>
    </div>
  );
}
