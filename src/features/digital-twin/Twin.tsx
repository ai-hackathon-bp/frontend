import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useState } from "react";
import { Sparkles, ReceiptText, LockKeyhole, RotateCcw } from "lucide-react";
import { api } from "../../api/client";
import type { Twin as TwinData, Product } from "../../types";
import {
  PageTitle,
  Loading,
  ErrorState,
  Empty,
  ProductIcon,
  Notice,
} from "../../components/ui";
import { money } from "../../utils/format";
import { ProductPicker } from "../receipts/ReceiptReview";
import TwinAnalytics from "./TwinAnalytics";
export default function Twin() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["twin"],
    queryFn: () => api<TwinData>("/digital-twin"),
  });
  const [product, setProduct] = useState<Product | null>(null);
  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) =>
      api<TwinData>("/digital-twin/" + path, "POST", body),
    onSuccess: (t) => qc.setQueryData(["twin"], t),
  });
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const t = q.data;
  const categories = [...new Set(t.preferences.map((p) => p.categoryId))];
  return (
    <div className="narrow">
      <PageTitle
        eyebrow="YOUR TASTE, TAKING SHAPE"
        title="My shopping preferences"
        action={
          <Link className="button secondary" to="/receipts/new">
            <ReceiptText size={17} />
            Add a receipt
          </Link>
        }
      >
        A reflection of your confirmed shopping choices. Always yours to change.
      </PageTitle>
      <div className="twin-summary">
        <div className="twin-avatar">
          <Sparkles size={38} />
        </div>
        <div className="grow">
          <h2>
            {categories.length
              ? "Your everyday favorites, remembered."
              : "A fresh start, made for you."}
          </h2>
          <p className="muted">
            {t.summary.receiptCount} confirmed receipts · {categories.length}{" "}
            observed categories
          </p>
        </div>
        <div>
          <span className="fine">Average observed spending</span>
          <strong>{money(t.summary.averageSpending)}</strong>
        </div>
      </div>
      <Notice>
        {t.confidenceNote} One substitution is an observation, not a permanent
        preference. Explicit choices override learning.
      </Notice>
      <TwinAnalytics profile={t} />
      {categories.length ? (
        <div className="twin-preferences">
          {categories.map((category) => {
            const prefs = t.preferences.filter(
              (p) => p.categoryId === category,
            );
            const best = prefs[0];
            return (
              <article className="panel preference-card" key={category}>
                <ProductIcon category={category} />
                <div className="grow">
                  <span className="eyebrow">WHEN YOU SAY “{category}”</span>
                  <h3>{best.productName}</h3>
                  <p className="muted">
                    {best.source === "EXPLICIT"
                      ? "Your explicit choice."
                      : `${best.observationCount} confirmed receipts · observed preference`}
                  </p>
                  <details>
                    <summary>See evidence & other choices</summary>
                    {prefs.map((p) => (
                      <div className="preference-evidence" key={p.id}>
                        <strong>{p.productName}</strong>
                        <p className="fine">
                          {p.source.toLowerCase()} · {p.observationCount}{" "}
                          observations
                        </p>
                        <div className="evidence-links">
                          {p.evidenceReceiptIds.map((id) => (
                            <Link key={id} to={`/receipts/${id}`}>
                              Receipt #{id}
                            </Link>
                          ))}
                        </div>
                        <div className="actions">
                          <button
                            className="text-link"
                            onClick={() =>
                              action.mutate({
                                path: "preferences",
                                body: {
                                  productId: p.productId,
                                  action: "PREFER",
                                },
                              })
                            }
                          >
                            Prefer by default
                          </button>
                          <button
                            className="text-link danger"
                            onClick={() =>
                              action.mutate({
                                path: "preferences",
                                body: {
                                  productId: p.productId,
                                  action: "REJECT",
                                },
                              })
                            }
                          >
                            Reject this product
                          </button>
                          {p.source === "EXPLICIT" && (
                            <button
                              className="text-link"
                              onClick={() =>
                                action.mutate({
                                  path: "preferences",
                                  body: {
                                    productId: p.productId,
                                    action: "CLEAR",
                                  },
                                })
                              }
                            >
                              Return to learning
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </details>
                </div>
                <span className="badge full_match">
                  {best.source === "EXPLICIT" ? (
                    <LockKeyhole size={13} />
                  ) : (
                    <Sparkles size={13} />
                  )}{" "}
                  {best.source === "EXPLICIT" ? "You chose" : "Observed"}
                </span>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty title="Your twin is ready to learn">
          <p>
            Review and confirm a receipt to build your first observed
            preferences.
          </p>
        </Empty>
      )}
      <div className="panel">
        <h3>Your favourite products</h3>
        <p className="muted">
          An explicit choice takes priority over inferred purchase patterns.
        </p>
        <ProductPicker
          value={product?.id || null}
          onChange={setProduct}
          label="Preferred product"
        />
        <button
          className="button secondary"
          disabled={!product || action.isPending}
          onClick={() =>
            action.mutate({
              path: "preferences",
              body: { productId: product!.id, action: "PREFER" },
            })
          }
        >
          Save explicit preference
        </button>
      </div>
      {t.rejections.length > 0 && (
        <div className="panel">
          <h3>Products you’ve rejected</h3>
          {t.rejections.map((r) => (
            <div className="confirmed-line" key={r.id}>
              <span>{r.productName}</span>
              <button
                className="text-link"
                onClick={() =>
                  action.mutate({
                    path: "preferences",
                    body: { productId: r.productId, action: "CLEAR" },
                  })
                }
              >
                Allow again
              </button>
            </div>
          ))}
        </div>
      )}
      {action.error && <ErrorState error={action.error} />}
      <div className="twin-controls">
        <Link className="text-link" to="/history">
          View purchase history
        </Link>
        <button
          className="text-link danger"
          disabled={action.isPending}
          onClick={() => {
            if (
              window.confirm(
                "Reset all preferences and rejections? Older receipts remain in history but stop influencing your twin.",
              )
            )
              action.mutate({ path: "reset" });
          }}
        >
          <RotateCcw size={15} />
          Reset my shopping preferences
        </button>
      </div>
    </div>
  );
}
