"use client";

import { AGE_GROUP_LABELS } from "@littlesteps/shared";
import Link from "next/link";

import { QueryBoundary } from "@/components/shared/QueryBoundary";
import {
  Badge,
  Button,
  type Column,
  DataTable,
  EmptyState,
  Skeleton,
} from "@/components/ui-parent";
import { ROUTES } from "@/lib/routes";

import { type Child, useChildren } from "../children/useChildren";
import { type Reward, type ShelfReward, useRewards } from "../rewards/rewardsData";
import { type DashboardSummary, useDashboardSummary } from "./dashboardData";
import { dateOf } from "./format";
import { type ProgressCategory, useProgress } from "./reportData";

type Lesson = ProgressCategory["lessons"][number];

const STATUS_WORDS = {
  COMPLETED: "Completed",
  IN_PROGRESS: "In progress",
  NOT_STARTED: "Not started",
} as const;

function starsText(lesson: Lesson): string {
  return lesson.status === "NOT_STARTED" ? "None yet" : `${lesson.bestStars} of 3 stars`;
}

const LESSON_COLUMNS: Column<Lesson>[] = [
  { id: "lesson", header: "Lesson", rowHeader: true, cell: (l) => l.title },
  {
    id: "status",
    header: "Status",
    cell: (l) => (
      <Badge tone={l.status === "COMPLETED" ? "success" : "neutral"}>
        {STATUS_WORDS[l.status]}
      </Badge>
    ),
  },
  { id: "stars", header: "Stars", cell: starsText },
  {
    id: "completed",
    header: "Completed on",
    cell: (l) => (l.completedAt ? dateOf(l.completedAt) : "Not yet"),
  },
];

const BADGE_COLUMNS: Column<ShelfReward & { earnedAt: string }>[] = [
  { id: "badge", header: "Badge", rowHeader: true, cell: (r) => r.title },
  { id: "about", header: "What it is for", cell: (r) => r.description },
  { id: "earned", header: "Earned on", cell: (r) => dateOf(r.earnedAt) },
];

interface ReportData {
  summary: DashboardSummary;
  progress: ProgressCategory[];
  rewards: (Reward & { earnedAt: string | null })[];
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-surface p-4 shadow-card print:break-inside-avoid">
      <dt className="text-ui-sm font-semibold text-fg-muted">{label}</dt>
      <dd className="text-ui-xl font-bold text-fg">{value}</dd>
    </div>
  );
}

function Report({ child, data }: { child: Child; data: ReportData }) {
  const { summary, progress, rewards } = data;
  const earned = rewards.filter(
    (r): r is ShelfReward & { earnedAt: string } => r.earnedAt !== null,
  );
  return (
    <article className="flex flex-col gap-8 print:gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-kid-title font-bold">{`Progress report for ${child.nickname}`}</h1>
        <p className="text-fg-muted">
          {AGE_GROUP_LABELS[child.ageGroup]}. Report made on {dateOf(new Date().toISOString())}.
          {summary.lastPlayedAt
            ? ` Last played on ${dateOf(summary.lastPlayedAt)}.`
            : " Has not played yet."}
        </p>
      </header>

      <section aria-labelledby="glance" className="flex flex-col gap-3">
        <h2 id="glance" className="font-heading text-ui-xl font-bold">
          At a glance
        </h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Stars" value={String(summary.totalStars)} />
          <Stat
            label="Lessons completed"
            value={`${summary.lessons.completed} of ${summary.lessons.total}`}
          />
          <Stat
            label="Categories explored"
            value={`${summary.categoriesExplored} of ${summary.categories.length}`}
          />
          <Stat
            label="Badges earned"
            value={`${summary.rewards.earned} of ${summary.rewards.total}`}
          />
        </dl>
      </section>

      <section aria-labelledby="explored" className="flex flex-col gap-3 print:break-inside-avoid">
        <h2 id="explored" className="font-heading text-ui-xl font-bold">
          Categories explored
        </h2>
        <ul className="flex flex-col gap-2">
          {summary.categories.map((c) => (
            <li key={c.slug} className="flex flex-wrap items-center gap-3" data-category={c.slug}>
              <span className="min-w-48 font-semibold">{c.title}</span>
              <Badge tone={c.explored ? "success" : "neutral"}>
                {c.explored ? "Explored" : "Not tried yet"}
              </Badge>
              <span className="text-fg-muted">{`${c.completedCount} of ${c.lessonCount} lessons completed`}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="lessons" className="flex flex-col gap-4">
        <h2 id="lessons" className="font-heading text-ui-xl font-bold">
          Lessons
        </h2>
        {progress.map((category) => (
          <div
            key={category.slug}
            className="flex flex-col gap-2 print:break-inside-avoid"
            data-lessons={category.slug}
          >
            <h3 className="text-ui-lg font-semibold">{category.title}</h3>
            <DataTable
              caption={`${category.title} lessons`}
              hideCaption
              columns={LESSON_COLUMNS}
              rows={category.lessons}
              getRowKey={(l) => l.id}
              emptyMessage="No lessons suit this age group yet."
            />
          </div>
        ))}
      </section>

      <section aria-labelledby="badges" className="flex flex-col gap-3 print:break-inside-avoid">
        <h2 id="badges" className="font-heading text-ui-xl font-bold">
          Badges
        </h2>
        <DataTable
          caption="Badges earned"
          hideCaption
          columns={BADGE_COLUMNS}
          rows={earned}
          getRowKey={(r) => r.code}
          emptyMessage="No badges earned yet."
        />
      </section>

      <p className="text-ui-sm text-fg-muted">
        Stars show the best result in each lesson. This report only counts what was played in
        LittleSteps. It is not an assessment of your child.
      </p>
    </article>
  );
}

function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-8 w-80" />
      <Skeleton className="h-24" />
      <Skeleton className="h-64" />
    </div>
  );
}

function ChildReport({ child }: { child: Child }) {
  const summary = useDashboardSummary(child.id);
  const progress = useProgress(child.id);
  const rewards = useRewards(child.id);
  const all = [summary, progress, rewards];
  // One query-like object for the three requests: loading until all are in, failed if any fails.
  const combined = {
    isPending: all.some((q) => q.isPending),
    isError: all.some((q) => q.isError),
    isFetching: all.some((q) => q.isFetching),
    error: all.find((q) => q.isError)?.error ?? null,
    data:
      summary.data && progress.data && rewards.data
        ? ({ summary: summary.data, progress: progress.data, rewards: rewards.data } as ReportData)
        : undefined,
    refetch: () => Promise.all(all.filter((q) => q.isError).map((q) => q.refetch())),
  };
  return (
    <QueryBoundary query={combined as never} loading={<ReportSkeleton />}>
      {(data: ReportData) => <Report child={child} data={data} />}
    </QueryBoundary>
  );
}

/**
 * A child's progress report (TKT-067): at a glance, categories explored, every lesson by
 * category with its status and stars, and the badges earned with their dates. Plain tables with
 * captions, so it reads well with a screen reader and **prints cleanly**: the parent frame, the
 * buttons and the links are hidden when printing, and tables are kept together on a page.
 */
export function ReportPage({ childId }: { childId: string }) {
  const children = useChildren();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link
          href={ROUTES.dashboard}
          className="min-h-touch-parent text-ui-base font-semibold underline"
        >
          Back to the dashboard
        </Link>
        <Button variant="secondary" className="ml-auto" onClick={() => window.print()}>
          Print this report
        </Button>
      </div>
      <QueryBoundary query={children}>
        {(list) => {
          const child = list.find((c) => c.id === childId);
          return child ? (
            <ChildReport child={child} />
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
