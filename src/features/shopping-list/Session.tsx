import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, Link, useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import type { ShoppingSession } from "../../types";
import { PageTitle, Loading, ErrorState } from "../../components/ui";
import {
  PrimaryButton,
  BottomActionBar,
  ProgressIndicator,
} from "../../components/journey";
import { money } from "../../utils/format";

export default function Session() {
  const { id } = useParams();
  const nav = useNavigate(),
    qc = useQueryClient();
  const q = useQuery({
    queryKey: ["session", id],
    queryFn: () => api<ShoppingSession>(`/shopping-sessions/${id}`),
  });
  const check = useMutation({
    mutationFn: (body: unknown) =>
      api<ShoppingSession>(`/shopping-sessions/${id}`, "PATCH", body),
    onSuccess: (s) => qc.setQueryData(["session", id], s),
  });
  const complete = useMutation({
    mutationFn: () =>
      api<ShoppingSession>(`/shopping-sessions/${id}/complete`, "POST"),
    onSuccess: (s) => {
      qc.setQueryData(["session", id], s);
      nav(`/shopping/session/${id}/receipt`);
    },
  });
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const s = q.data,
    collected = s.items.filter((i) => i.purchased).length;
  return (
    <div className="narrow">
      <p className="journey-step">YOUR SHOPPING CHECKLIST</p>
      <PageTitle title="One good shop.">{s.storeName}</PageTitle>
      <ProgressIndicator value={collected} total={s.items.length} />
      <div className="panel">
        {s.items.map((i) => (
          <label className="session-check" key={i.id}>
            <input
              type="checkbox"
              checked={!!i.purchased}
              disabled={check.isPending || s.status !== "ACTIVE"}
              onChange={(e) =>
                check.mutate({ itemId: i.id, purchased: e.target.checked })
              }
            />
            <div>
              <strong>{i.productName || i.intent}</strong>
              <p className="fine">
                {i.quantity} {i.unit.toLowerCase()}
              </p>
            </div>
          </label>
        ))}
      </div>
      {(check.error || complete.error) && (
        <ErrorState error={check.error || complete.error} />
      )}
      <BottomActionBar
        summary={
          s.estimatedTotal != null
            ? "Estimated total · " + money(s.estimatedTotal)
            : "Some prices are unknown. Check in store."
        }
      >
        {s.status === "ACTIVE" ? (
          <PrimaryButton
            disabled={complete.isPending || check.isPending}
            onClick={() => complete.mutate()}
          >
            {complete.isPending ? "Finishing…" : "Finish shopping"}
          </PrimaryButton>
        ) : (
          <Link className="button" to={`/shopping/session/${id}/receipt`}>
            Add your receipt
          </Link>
        )}
      </BottomActionBar>
      <p className="fine">
        Prices and stores are synthetic demo data. A receipt is optional.
      </p>
    </div>
  );
}
