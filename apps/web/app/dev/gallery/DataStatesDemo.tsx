"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";

import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { QueryBoundary } from "@/components/shared/QueryBoundary";
import { Button, Card } from "@/components/ui-parent";
import { apiClient, createApiClient } from "@/services/apiClient";

const healthSchema = z.object({ status: z.literal("ok") });

/** A client pointed at a port where nothing listens, to show the "no connection" message. */
const unreachableClient = createApiClient({
  baseUrl: "http://localhost:1/api/v1",
  timeoutMs: 3000,
});

function DemoCalls() {
  const health = useQuery({
    queryKey: ["dev", "health"],
    queryFn: ({ signal }) => apiClient.get("/health", { schema: healthSchema, signal }),
  });
  const missing = useQuery({
    queryKey: ["dev", "missing"],
    queryFn: ({ signal }) => apiClient.get("/this-route-does-not-exist", { signal }),
  });
  const offline = useQuery({
    queryKey: ["dev", "offline"],
    queryFn: ({ signal }) => unreachableClient.get("/health", { signal }),
  });

  return (
    <div className="flex flex-col gap-4">
      <Card title="Success: GET /health through the proxy" headingLevel={4}>
        <QueryBoundary query={health}>
          {(data) => <p data-testid="health-result">API says: {data.status}</p>}
        </QueryBoundary>
      </Card>
      <Card title="Not found: a 404 with the API's error body" headingLevel={4}>
        <QueryBoundary query={missing}>{() => <p>unexpected success</p>}</QueryBoundary>
      </Card>
      <Card title="No connection: server unreachable" headingLevel={4}>
        <QueryBoundary query={offline}>{() => <p>unexpected success</p>}</QueryBoundary>
      </Card>
    </div>
  );
}

/**
 * Real calls through the real API client, each shown with the standard loading and error
 * components. The calls only start when you press the button, so opening the gallery sends
 * nothing. Development only.
 */
export function DataStatesDemo() {
  const [started, setStarted] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      {started ? (
        <DemoCalls />
      ) : (
        <div>
          <Button onClick={() => setStarted(true)}>Run the demo calls</Button>
        </div>
      )}
      <Card title="Loading and the child error look" headingLevel={4}>
        <div className="flex flex-col gap-4">
          <LoadingState />
          <div data-theme="child" className="rounded-card bg-page p-2 font-body text-fg">
            <ErrorState variant="child" error={new Error("demo")} onRetry={() => undefined} />
          </div>
        </div>
      </Card>
    </div>
  );
}
