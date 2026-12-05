import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { ErrorState } from "../components/ui";

type Result = { dryRun: boolean; candidateGroups: number; candidateDuplicates: number; mergedThisRun: number; deferredMissingIdentity: number; groups: {canonicalId: number; productIds: number[]; name: string; method: string}[] };
type Job = { id: string; status: "RUNNING" | "COMPLETE" | "FAILED"; dryRun: boolean; result: Result | null; error: string | null };
const jobKey = ["canonical-maintenance-job"];

export default function CanonicalCatalogPanel() {
  const qc = useQueryClient();
  const metrics = useQuery({queryKey: ["canonical-metrics"], queryFn: () => api<Record<string, number>>("/admin/catalog/metrics")});
  const job = useQuery({
    queryKey: jobKey,
    queryFn: async () => (await api<Job | undefined>("/admin/catalog/canonicalize/jobs/latest")) ?? null,
    refetchInterval: q => q.state.data?.status === "RUNNING" ? 1000 : 5000,
  });
  const start = useMutation({
    mutationFn: (dryRun: boolean) => api<Job>(`/admin/catalog/canonicalize/jobs?dryRun=${dryRun}&limit=100`, "POST"),
    onSuccess: async data => {
      await qc.cancelQueries({queryKey: jobKey});
      qc.setQueryData(jobKey, data);
    },
    onError: () => { qc.invalidateQueries({queryKey: jobKey}); },
  });
  useEffect(() => {
    if (job.data?.status === "COMPLETE") qc.invalidateQueries({queryKey: ["canonical-metrics"]});
  }, [job.data?.id, job.data?.status, qc]);
  const busy = start.isPending || job.data?.status === "RUNNING";
  const result = job.data?.status === "COMPLETE" ? job.data.result : null;
  return <section className="panel">
    <h2>Canonical catalog</h2><p>Verified identity is separate from shopping substitutes. Incomplete identities stay separate for review.</p>
    <div className="dev-metrics">{Object.entries(metrics.data ?? {}).map(([label, count]) => <div key={label}><strong>{count.toLocaleString()}</strong><span>{label.replace(/([A-Z])/g, " $1")}</span></div>)}</div>
    <div className="actions">
      <button className="button secondary" disabled={busy || job.isPending} onClick={() => start.mutate(true)}>Preview duplicate merges</button>
      {result?.dryRun && result.candidateDuplicates > 0 && <button className="button" disabled={busy} onClick={() => start.mutate(false)}>Apply up to 100 verified identity merges</button>}
    </div>
    {busy && <p role="status">{job.data?.dryRun === false ? "Applying verified merges" : "Scanning duplicate identities"}… You can leave this page; the server continues the job.</p>}
    {(start.error || job.error || metrics.error) && <ErrorState error={start.error || job.error || metrics.error} />}
    {job.data?.status === "FAILED" && <p role="alert">{job.data.error}</p>}
    {result && <><p>{result.dryRun ? "Preview" : "Applied"}: {result.candidateGroups} groups · {result.mergedThisRun} merged · {result.deferredMissingIdentity} identities need more evidence.</p><details><summary>Inspect identity groups</summary><ul>{result.groups.map(g => <li key={g.canonicalId}>{g.name} · IDs {g.productIds.join(", ")} → {g.canonicalId} · {g.method}</li>)}</ul></details></>}
    <p className="fine">Job status survives page reloads. After a server restart, run a new preview; completed merges stay saved.</p>
  </section>;
}
