import { QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/api-error";

import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";
import { QueryBoundary } from "./QueryBoundary";
import { QueryProvider } from "./QueryProvider";

const serverError = new ApiError({
  kind: "http",
  status: 500,
  message: "SERVER TEXT secret",
  requestId: "req-abc-123",
});

describe("ErrorState (parent)", () => {
  it("is announced as an alert, friendly, and does not show the server's text", () => {
    render(<ErrorState error={serverError} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong on our side");
    expect(alert).not.toHaveTextContent(/SERVER TEXT|secret|500/);
  });

  it("shows a support reference when there is one", () => {
    render(<ErrorState error={serverError} />);
    expect(screen.getByRole("alert")).toHaveTextContent("req-abc-123");
  });

  it("has no reference for errors that have none", () => {
    render(<ErrorState error={new Error("x")} />);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/reference/i);
  });

  it("offers Try again that calls onRetry", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState error={serverError} onRetry={onRetry} />);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("does not offer Try again when it cannot help or there is nothing to call", () => {
    const { rerender } = render(
      <ErrorState
        error={new ApiError({ kind: "http", status: 404, code: "NOT_FOUND", message: "x" })}
        onRetry={() => undefined}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<ErrorState error={serverError} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("ignores taps while a retry is running (and says so to assistive technology)", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState error={serverError} onRetry={onRetry} retrying />);
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button).toHaveAttribute("aria-busy", "true");
    await user.click(button);
    expect(onRetry).not.toHaveBeenCalled();
  });
});

describe("ErrorState (child)", () => {
  it("uses short gentle words with no codes, references or server text", () => {
    render(<ErrorState variant="child" error={serverError} onRetry={() => undefined} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Oops! Let's try again");
    expect(alert).not.toHaveTextContent(/req-abc|SERVER|500|error/i);
  });

  it("has one big Try again button (at least 64 px) that retries", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState variant="child" error={serverError} onRetry={onRetry} />);
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.className).toContain("min-h-touch-child");
    await user.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("LoadingState", () => {
  it("tells screen readers it is loading, with a custom label if given", () => {
    const { rerender } = render(<LoadingState />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    rerender(<LoadingState label="Loading your children" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading your children");
  });

  it("child variant shows the word Loading as visible text", () => {
    render(<LoadingState variant="child" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });
});

function Harness({
  queryFn,
  variant,
  isEmpty,
}: {
  queryFn: () => Promise<string[]>;
  variant?: "parent" | "child";
  isEmpty?: (data: string[]) => boolean;
}) {
  const query = useQuery({ queryKey: ["harness"], queryFn, retry: false });
  return (
    <QueryBoundary
      query={query}
      {...(variant ? { variant } : {})}
      {...(isEmpty ? { isEmpty } : {})}
      empty={<p>Nothing here yet</p>}
    >
      {(items) => (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </QueryBoundary>
  );
}

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient();
  return render(<QueryProvider client={client}>{ui}</QueryProvider>);
}

describe("QueryBoundary", () => {
  it("shows loading, then the data", async () => {
    renderWithClient(<Harness queryFn={async () => ["Ada", "Bo"]} />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the empty content when there is nothing", async () => {
    renderWithClient(<Harness queryFn={async () => []} isEmpty={(d) => d.length === 0} />);
    expect(await screen.findByText("Nothing here yet")).toBeInTheDocument();
  });

  it("shows the data (not the empty content) when isEmpty is not given", async () => {
    renderWithClient(<Harness queryFn={async () => []} />);
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(screen.queryByText("Nothing here yet")).not.toBeInTheDocument();
  });

  it("shows a friendly error, and Try again fetches again and then shows the data", async () => {
    const user = userEvent.setup();
    const queryFn = vi
      .fn<() => Promise<string[]>>()
      .mockRejectedValueOnce(new ApiError({ kind: "network", status: 0, message: "x" }))
      .mockResolvedValue(["Ada"]);
    renderWithClient(<Harness queryFn={queryFn} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not reach LittleSteps");

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it("uses the child look when asked", async () => {
    renderWithClient(
      <Harness
        variant="child"
        queryFn={async () => {
          throw new ApiError({ kind: "http", status: 500, message: "x" });
        }}
      />,
    );
    expect(await screen.findByText("Oops! Let's try again")).toBeInTheDocument();
  });
});

describe("QueryProvider", () => {
  function Probe({ seen }: { seen: QueryClient[] }) {
    seen.push(useQueryClient());
    return null;
  }

  it("keeps the same client across re-renders", () => {
    const seen: QueryClient[] = [];
    const { rerender } = render(
      <QueryProvider>
        <Probe seen={seen} />
      </QueryProvider>,
    );
    rerender(
      <QueryProvider>
        <Probe seen={seen} />
      </QueryProvider>,
    );
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen).size).toBe(1);
  });

  it("two separate mounts get separate clients (nothing is shared between sessions)", () => {
    const a: QueryClient[] = [];
    const b: QueryClient[] = [];
    render(
      <>
        <QueryProvider>
          <Probe seen={a} />
        </QueryProvider>
        <QueryProvider>
          <Probe seen={b} />
        </QueryProvider>
      </>,
    );
    expect(a[0]).not.toBe(b[0]);
  });
});
