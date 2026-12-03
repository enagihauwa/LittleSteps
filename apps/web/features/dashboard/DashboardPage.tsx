"use client";

import { AGE_GROUP_LABELS } from "@littlesteps/shared";

import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { Badge, ButtonLink, Card, EmptyState, Skeleton } from "@/components/ui-parent";
import { historyHref, reportHref, ROUTES } from "@/lib/routes";

import { Avatar } from "../children/Avatar";
import { type Child, useChildren } from "../children/useChildren";
import { type DashboardSummary, useDashboardSummary } from "./dashboardData";
import { dateOf } from "./format";
import { PracticePanel } from "./PracticePanel";
import { useSelectedChild } from "./useSelectedChild";

/** One number with its label: a plain definition list item, readable by screen readers. */
function Stat({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  icon: string;
  tone: string;
}) {
  return (
    <div
      className={`flex flex-col gap-1 rounded-xl border-4 border-surface p-4 shadow-card ${tone}`}
    >
      <span aria-hidden="true" className="text-kid-heading leading-none">
        {icon}
      </span>
      <dt className="text-ui-sm font-semibold text-fg-muted">{label}</dt>
      <dd className="font-heading text-kid-heading font-bold text-fg">{value}</dd>
      {detail ? <dd className="text-ui-sm text-fg-muted">{detail}</dd> : null}
    </div>
  );
}

/** Each category's own picture and colours (decoration; the words say everything). */
const CATEGORY_LOOK: Record<string, { icon: string; soft: string; bar: string }> = {
  alphabet: { icon: "🔤", soft: "bg-berry-100", bar: "bg-cat-alphabet" },
  numbers: { icon: "🔢", soft: "bg-primary-100", bar: "bg-cat-numbers" },
  "colours-shapes": { icon: "🎨", soft: "bg-secondary-100", bar: "bg-cat-colours-shapes" },
  animals: { icon: "🐾", soft: "bg-leaf-100", bar: "bg-cat-animals" },
  objects: { icon: "🧸", soft: "bg-sun-100", bar: "bg-cat-objects" },
};
const DEFAULT_LOOK = { icon: "⭐", soft: "bg-sun-100", bar: "bg-brand" };

/**
 * A bar for "n of m". The words are always there; the bar is a second way to see it
 * (`role="progressbar"` with a name and values), and it never depends on colour alone.
 */
function ProgressBar({
  value,
  max,
  label,
  fill = "bg-brand",
}: {
  value: number;
  max: number;
  label: string;
  fill?: string;
}) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value} of ${max}`}
      className="h-4 w-full overflow-hidden rounded-full border-2 border-border-strong bg-page"
    >
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${percent}%` }} />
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
        <Stat
          label="Stars"
          value={String(summary.totalStars)}
          detail="best stars across lessons"
          icon="⭐"
          tone="bg-sun-100"
        />
        <Stat
          label="Lessons"
          value={`${summary.lessons.completed} of ${summary.lessons.total}`}
          detail="completed"
          icon="📖"
          tone="bg-primary-100"
        />
        <Stat
          label="Categories"
          value={`${summary.categoriesExplored} of ${summary.categories.length}`}
          detail="explored"
          icon="🧭"
          tone="bg-leaf-100"
        />
        <Stat
          label="Badges"
          value={`${summary.rewards.earned} of ${summary.rewards.total}`}
          detail="earned"
          icon="🏅"
          tone="bg-berry-100"
        />
      </dl>

      <Card title="Progress by category">
        <ul className="flex flex-col gap-5">
          {summary.categories.map((category) => {
            const look = CATEGORY_LOOK[category.slug] ?? DEFAULT_LOOK;
            return (
              <li
                key={category.slug}
                className="flex items-center gap-4"
                data-category={category.slug}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-14 shrink-0 items-center justify-center rounded-lg text-kid-heading ${look.soft}`}
                >
                  {look.icon}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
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
                    fill={look.bar}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <PracticePanel childId={child.id} />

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
      <div className="flex flex-wrap items-center gap-4 rounded-xl border-4 border-rainbow-yellow bg-surface p-4 shadow-card">
        <Avatar avatarKey={child.avatarKey} size={72} />
        <div className="flex flex-col">
          <span className="font-heading text-kid-title font-bold">{child.nickname}</span>
          <span className="text-ui-sm text-fg-muted">{AGE_GROUP_LABELS[child.ageGroup]}</span>
        </div>
        {list.length > 1 ? (
          <fieldset className="ml-auto flex flex-col gap-1">
            <legend className="text-ui-sm font-semibold text-fg-muted">Child</legend>
            <div className="flex flex-wrap gap-2">
              {list.map((c) => (
                <label
                  key={c.id}
                  className={`flex min-h-touch-parent cursor-pointer items-center gap-2 rounded-full border-4 py-1 pr-4 pl-1 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-focus ${
                    c.id === child.id ? "border-brand bg-primary-100" : "border-border bg-surface"
                  }`}
                >
                  <input
                    type="radio"
                    name="dashboard-child"
                    value={c.id}
                    checked={c.id === child.id}
                    onChange={() => select(c.id)}
                    className="sr-only"
                  />
                  <Avatar avatarKey={c.avatarKey} size={32} />
                  {c.nickname}
                </label>
              ))}
            </div>
          </fieldset>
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
      <h1 className="font-heading text-kid-title font-bold">Dashboard</h1>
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
