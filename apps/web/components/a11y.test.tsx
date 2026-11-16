import { QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { describe, it, vi } from "vitest";

import AuthForgotPage from "@/app/(auth)/forgot-password/page";
import AuthLoginPage from "@/app/(auth)/login/page";
import AuthRegisterPage from "@/app/(auth)/register/page";
import AuthResetPage from "@/app/(auth)/reset-password/page";
import ChildError from "@/app/(child)/error";
import ChildNotFound from "@/app/(child)/not-found";
import PlayPage from "@/app/(child)/play/page";
import MarketingPage from "@/app/(marketing)/page";
import DashboardPage from "@/app/(parent)/dashboard/page";
import ErrorPage from "@/app/error";
import NotFound from "@/app/not-found";
import { AnnouncerProvider } from "@/components/shared/Announcer";
import { AudioButton } from "@/components/shared/AudioButton";
import { AudioProvider } from "@/components/shared/AudioProvider";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { QueryProvider } from "@/components/shared/QueryProvider";
import { SkipLink } from "@/components/shared/SkipLink";
import { SoundToggle } from "@/components/shared/SoundToggle";
import { AuthShell, ChildShell, MarketingShell, ParentShell } from "@/components/shell";
import { ButtonLink } from "@/components/ui-parent";
import { AudioService } from "@/lib/audio/audio-service";
import { AUDIO_MANIFEST } from "@/lib/audio/manifest";
import { ApiError } from "@/services/api-error";
import { expectNoA11yViolations } from "@/test-utils/axe";

vi.mock("@/services/apiClient", () => ({
  apiClient: {
    get: vi
      .fn()
      .mockResolvedValue({ privacyNoticeVersion: "2026-11-16", termsVersion: "2026-11-16" }),
    post: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useParams: () => ({}),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function withProviders(ui: ReactElement) {
  const audio = new AudioService({ manifest: AUDIO_MANIFEST, storage: null });
  return (
    <QueryProvider client={new QueryClient()}>
      <AnnouncerProvider>
        <AudioProvider service={audio}>{ui}</AudioProvider>
      </AnnouncerProvider>
    </QueryProvider>
  );
}

const serverError = new ApiError({ kind: "http", status: 500, message: "x", requestId: "r-1" });

describe("shells: automated accessibility checks (axe)", () => {
  it("parent shell, menu closed and open, with the account menu open", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ParentShell>
        <main id="main-content">
          <h1>Page</h1>
        </main>
      </ParentShell>,
    );
    await expectNoA11yViolations(container, { page: true });
    await user.click(screen.getByRole("button", { name: "Menu" }));
    await user.click(screen.getByRole("button", { name: "Account" }));
    await expectNoA11yViolations(container, { page: true });
  });

  it("child shell", async () => {
    const { container } = render(
      <ChildShell>
        <main id="main-content">
          <h1>Page</h1>
        </main>
      </ChildShell>,
    );
    await expectNoA11yViolations(container, { page: true });
  });

  it("marketing shell and auth shell", async () => {
    const marketing = render(
      <MarketingShell>
        <main id="main-content">
          <h1>Page</h1>
        </main>
      </MarketingShell>,
    );
    await expectNoA11yViolations(marketing.container, { page: true });
    marketing.unmount();
    const auth = render(
      <AuthShell>
        <main id="main-content">
          <h1>Page</h1>
        </main>
      </AuthShell>,
    );
    await expectNoA11yViolations(auth.container, { page: true });
  });

  it("skip link", async () => {
    const { container } = render(
      <>
        <SkipLink />
        <main id="main-content">
          <h1>Page</h1>
        </main>
      </>,
    );
    await expectNoA11yViolations(container, { page: true });
  });
});

describe("pages: automated accessibility checks (axe)", () => {
  it.each([
    ["landing", <MarketingPage key="m" />],
    ["log in", withProviders(<AuthLoginPage key="l" />)],
    ["forgot password", withProviders(<AuthForgotPage key="f" />)],
    ["reset password", withProviders(<AuthResetPage key="rp" />)],
    ["register", withProviders(<AuthRegisterPage key="r" />)],
    ["dashboard", <DashboardPage key="d" />],
    ["play", <PlayPage key="p" />],
    ["not found", <NotFound key="n" />],
    ["error", <ErrorPage key="e" error={new Error("x")} reset={() => undefined} />],
    ["child not found", <ChildNotFound key="cn" />],
    ["child error", <ChildError key="ce" error={new Error("x")} reset={() => undefined} />],
  ])("%s page", async (_name, page) => {
    const { container } = render(page);
    await expectNoA11yViolations(container, { page: true });
  });
});

describe("shared components: automated accessibility checks (axe)", () => {
  it("loading states", async () => {
    const parent = render(<LoadingState />);
    await expectNoA11yViolations(parent.container);
    parent.unmount();
    const child = render(<LoadingState variant="child" />);
    await expectNoA11yViolations(child.container);
  });

  it("error states: every variant, with and without retry and reference", async () => {
    const { container } = render(
      <>
        <ErrorState error={serverError} onRetry={() => undefined} />
        <ErrorState error={serverError} onRetry={() => undefined} retrying />
        <ErrorState error={new ApiError({ kind: "network", status: 0, message: "x" })} />
        <ErrorState error={new Error("plain")} />
        <ErrorState variant="child" error={serverError} onRetry={() => undefined} />
      </>,
    );
    await expectNoA11yViolations(container);
  });

  it("query boundary showing data, empty and error", async () => {
    const query = (over: object) =>
      ({
        isPending: false,
        isError: false,
        error: null,
        data: ["Ada"],
        refetch: () => Promise.resolve(undefined),
        isFetching: false,
        ...over,
      }) as never;
    const { container } = render(
      <>
        <QueryBoundary query={query({})}>{(d: string[]) => <p>{d.join(",")}</p>}</QueryBoundary>
        <QueryBoundary
          query={query({ data: [] })}
          isEmpty={(d: string[]) => d.length === 0}
          empty={<p>Nothing yet</p>}
        >
          {() => <p>never</p>}
        </QueryBoundary>
        <QueryBoundary query={query({ isError: true, error: serverError })}>
          {() => <p>never</p>}
        </QueryBoundary>
      </>,
    );
    await expectNoA11yViolations(container);
  });

  it("audio buttons and the sound switch, sound on and off", async () => {
    const user = userEvent.setup();
    const { container } = render(
      withProviders(
        <>
          <AudioButton caption="Chime" audioKey="chime" />
          <AudioButton caption="Apple" variant="primary" />
          <SoundToggle />
        </>,
      ),
    );
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole("switch", { name: "Sound" }));
    await expectNoA11yViolations(container);
  });

  it("link buttons in every variant", async () => {
    const { container } = render(
      <>
        <ButtonLink href="/a">Primary</ButtonLink>
        <ButtonLink href="/b" variant="secondary">
          Secondary
        </ButtonLink>
        <ButtonLink href="/c" variant="danger">
          Danger
        </ButtonLink>
        <ButtonLink href="/d" variant="ghost">
          Ghost
        </ButtonLink>
      </>,
    );
    await expectNoA11yViolations(container);
  });
});
