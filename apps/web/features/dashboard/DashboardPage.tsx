"use client";

import { AGE_GROUP_LABELS } from "@littlesteps/shared";

import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { Badge, ButtonLink, Card, EmptyState, Select, Skeleton } from "@/components/ui-parent";
import { historyHref, reportHref, ROUTES } from "@/lib/routes";

import { Avatar } from "../children/Avatar";
import { type Child, useChildren } from "../children/useChildren";
import { type DashboardSummary, useDashboardSummary } from "./dashboardData";
import { useSelectedChild } from "./useSelectedChild";

const dateOf = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(iso),
  );

/** One number with its label: a plain definition list item, readable by screen readers. */
function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-surface p-5 shadow-card">
      <dt className="text-ui-sm font-semibold text-fg-muted">{label}</dt>
      <dd className="text-ui-2xl font-bold text-fg">{value}</dd>
      {detail ? <dd className="text-ui-sm text-fg-muted">{detail}</dd> : null}
    </div>
  );
}

/**
 * A bar for "n of m". The words are always there; the bar is a second way to see it
 * (`role="progressbar"` with a name and values), and it never depends on colour alone.
 */
function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value} of ${max}`}
      className="h-3 w-full overflow-hidden rounded-full border-2 border-border-strong bg-page"
    >
      <div className="h-full bg-brand" style={{ width: `${percent}%` }} />
    </div>
  );
}

function Summary({ child, summary }: { child: Child; summary: DashboardSummary }) {
  const played = summary.lessons.completed > 0 || summary.lastPlayedAt !== null;
  return (
    <div className="flex flex-col gap-6">
      {played ? (
        <p data-last-played className="text-fg-muted">
          {`${child.nickname} last played on ${dateOf(summary.lastPlayedAt as string)}.`}
        </p>
      ) : (
        <EmptyState
          icon="🌱"
          title={`${child.nickname} has not played yet`}
          description="When they finish their first game, their progress will appear here. You can open Play mode for them from the Children page."
          action={
            <ButtonLink href={ROUTES.children} variant="secondary">
              Go to Children
            </ButtonLink>
          }
        />
      )}

      <dl
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        aria-label={`${child.nickname}'s progress`}
      >
        <Stat label="Stars" value={String(summary.totalStars)} detail="best stars across lessons" />
        <Stat
          label="Lessons"
          value={`${summary.lessons.completed} of ${summary.lessons.total}`}
          detail="completed"
        />
        <Stat
          label="Categories"
          value={`${summary.categoriesExplored} of ${summary.categories.length}`}
          detail="explored"
        />
        <Stat
          label="Badges"
          value={`${summary.rewards.earned} of ${summary.rewards.total}`}
          detail="earned"
        />
      </dl>

      <Card title="Progress by category">
        <ul className="flex flex-col gap-5">
          {summary.categories.map((category) => (
            <li key={category.slug} className="flex flex-col gap-2" data-category={category.slug}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{category.title}</span>
                <span className="flex items-center gap-3 text-ui-sm text-fg-muted">
                  <span>{`${category.completedCount} of ${category.lessonCount} lessons`}</span>
                  <Badge tone={category.explored ? "success" : "neutral"}>
                    {category.explored ? "Explored" : "Not tried yet"}
                  </Badge>
                </span>
              </div>
              <ProgressBar
                value={category.completedCount}
                max={category.lessonCount}
                label={`${category.title}: lessons completed`}
              />
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex flex-wrap gap-3">
        <ButtonLink href={reportHref(child.id)} variant="secondary">
          Progress report
        </ButtonLink>
        <ButtonLink href={historyHref(child.id)} variant="secondary">
          Activity history
        </ButtonLink>
      </div>
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-6 w-64" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function ChildDashboard({ children: list }: { children: Child[] }) {
  const { selected, select } = useSelectedChild(list.map((c) => c.id));
  const child = list.find((c) => c.id === selected) ?? list[0]!;
  const summary = useDashboardSummary(child.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar avatarKey={child.avatarKey} size={56} />
        <div className="flex flex-col">
          <span className="text-ui-xl font-semibold">{child.nickname}</span>
          <span className="text-ui-sm text-fg-muted">{AGE_GROUP_LABELS[child.ageGroup]}</span>
        </div>
        {list.length > 1 ? (
          <Select
            label="Child"
            className="ml-auto min-w-48"
            value={child.id}
            onChange={(event) => select(event.target.value)}
            options={list.map((c) => ({ value: c.id, label: c.nickname }))}
          />
        ) : null}
      </div>

      <QueryBoundary query={summary} loading={<SummarySkeleton />}>
        {(data) => <Summary child={child} summary={data} />}
      </QueryBoundary>
    </div>
  );
}

/**
 * The parent's landing page: pick a child (remembered in this browser) and see their progress at
 * a glance, with every number written out and bars that have text alternatives. Parent theme.
 */
export function DashboardPage() {
  const children = useChildren();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
      <h1 className="font-heading text-ui-xl font-bold">Dashboard</h1>
      <QueryBoundary
        query={children}
        isEmpty={(list) => list.length === 0}
        empty={
          <EmptyState
            icon="👋"
            title="No children yet"
            description="Add a child profile to see their progress here."
            action={<ButtonLink href={ROUTES.children}>Add a child</ButtonLink>}
          />
        }
      >
        {(list) => <ChildDashboard>{list}</ChildDashboard>}
      </QueryBoundary>
    </div>
  );
}
