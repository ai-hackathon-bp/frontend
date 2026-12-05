import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import CanonicalCatalogPanel from "./CanonicalCatalogPanel";
import { api } from "../api/client";
vi.mock("../api/client", () => ({api: vi.fn()}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const running = {id: "job-1", status: "RUNNING", dryRun: true, result: null, error: null as string | null};
const complete = {...running, status: "COMPLETE", result: {dryRun: true, candidateGroups: 1, candidateDuplicates: 1, mergedThisRun: 0, deferredMissingIdentity: 7, groups: [{canonicalId: 1, productIds: [1, 2], name: "Milk", method: "EXACT_ATTRIBUTES"}]}};
function show() {
  const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
  const mounted = render(<QueryClientProvider client={qc}><MemoryRouter><CanonicalCatalogPanel/></MemoryRouter></QueryClientProvider>);
  return {qc, ...mounted};
}
it("returns promptly to a polling job and exposes apply only after a successful preview", async () => {
  let latest: unknown = undefined;
  vi.mocked(api).mockImplementation(async (path, method) => {
    if (method === "POST") { latest = running; return running as never; }
    return (path.endsWith("/metrics") ? {} : latest) as never;
  });
  const {qc} = show();
  const preview = await screen.findByRole("button", {name: "Preview duplicate merges"});
  await waitFor(() => expect(preview).toBeEnabled());
  fireEvent.click(preview);
  expect(await screen.findByRole("status")).toHaveTextContent("Scanning duplicate identities");
  expect(preview).toBeDisabled();
  expect(screen.queryByRole("button", {name: /Apply up to/})).not.toBeInTheDocument();
  latest = complete;
  await act(async () => { await qc.refetchQueries({queryKey: ["canonical-maintenance-job"]}); });
  expect(await screen.findByRole("button", {name: /Apply up to/})).toBeEnabled();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(vi.mocked(api).mock.calls.filter(c => c[1] === "POST")).toEqual([["/admin/catalog/canonicalize/jobs?dryRun=true&limit=100", "POST"]]);
});
it("recovers an existing job on reload and surfaces server failure without offering apply", async () => {
  let latest = running;
  vi.mocked(api).mockImplementation(async path => (path.endsWith("/metrics") ? {} : latest) as never);
  const {qc} = show();
  expect(await screen.findByRole("status")).toBeVisible();
  expect(vi.mocked(api).mock.calls.every(c => c[1] !== "POST")).toBe(true);
  latest = {...running, status: "FAILED", error: "Catalog maintenance failed."} as typeof running;
  await act(async () => { await qc.refetchQueries({queryKey: ["canonical-maintenance-job"]}); });
  expect(await screen.findByRole("alert")).toHaveTextContent("Catalog maintenance failed.");
  expect(screen.getByRole("button", {name: "Preview duplicate merges"})).toBeEnabled();
  expect(screen.queryByRole("button", {name: /Apply up to/})).not.toBeInTheDocument();
});
