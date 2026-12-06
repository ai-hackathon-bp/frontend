import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ReceiptText,
  Heart,
  Store,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";
import { api } from "../../api/client";
import { ErrorState, Loading, ProductIcon } from "../../components/ui";
import { ProductOffer } from "../../components/ProductOffer";
import { ProductPicker } from "../receipts/ReceiptReview";
import type { Product, Twin } from "../../types";
import "./profile.css";
import TwinAnalytics from "./TwinAnalytics";
const TwinAvatar = lazy(() => import("./avatar/TwinAvatar"));
interface Favorite extends Product {
  purchaseCount: number;
  lastPurchase: string | null;
  explicit: boolean;
  brandId: number;
}
interface Association {
  intent: string;
  productId: number;
  productName: string;
  observations: number;
  source: string;
  strength?: string;
}
interface ProfileData extends Twin {
  favoriteProducts: Favorite[];
  historicalProducts: Favorite[];
  favoriteStores: {
    storeId: number | null;
    name: string;
    purchaseCount: number;
    lastPurchase: string | null;
    explicit?: boolean;
  }[];
  associations: Association[];
  semantic: { summary: string; provider: string; updatedAt: string } | null;
  learning: { status: string; errorReason?: string };
  brandPreferences: { categoryId: string; brandId: number; brand: string }[];
}
export default function Profile() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["profile"],
    queryFn: () => api<ProfileData>("/profile"),
    refetchInterval: 10000,
  });
  const [selected, setSelected] = useState<Product | null>(null),
    [intent, setIntent] = useState(""),
    [learning, setLearning] = useState(false);
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const stamp = q.data?.semantic?.updatedAt;
    if (!stamp) return;
    if (previous.current && previous.current !== stamp) {
      setLearning(true);
      const timer = setTimeout(() => setLearning(false), 5000);
      previous.current = stamp;
      return () => clearTimeout(timer);
    }
    previous.current = stamp;
  }, [q.data?.semantic?.updatedAt]);
  const action = useMutation({
    mutationFn: ({
      path,
      body,
      method = "POST",
    }: {
      path: string;
      body?: unknown;
      method?: string;
    }) => api<ProfileData>("/digital-twin/" + path, method, body),
    onSuccess: (d) => {
      qc.setQueryData(["profile"], d);
      qc.invalidateQueries({ queryKey: ["twin"] });
    },
  });
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading layout="profile" label="Loading your Shopping Twin…" />;
  const p = q.data;
  const busy = ["PENDING", "RUNNING"].includes(p.learning.status);
  const preference = (productId: number, type: string) =>
    action.mutate({ path: "preferences", body: { productId, action: type } });
  return (
    <div className="profile-page">
      <Link className="back-link" to="/">
        ← Back to shopping
      </Link>
      <div className="profile-heading">
        <div>
          <h1>My Shopping Twin</h1>
        </div>
        <Link className="button secondary" to="/receipts/new">
          <ReceiptText size={17} /> Add a receipt
        </Link>
      </div>
      <section className="profile-hero">
        <Suspense
          fallback={
            <div className="avatar-stage avatar-loading">
              Getting your Twin ready…
            </div>
          }
        >
          <TwinAvatar learning={learning} />
        </Suspense>
        <div className="profile-intro">
          <span className="profile-kicker" role="status">
            <span />
            {busy ? "Learning…" : p.learning.status === "FAILED" ? "Learning paused" : p.summary.receiptCount ? "Model ready" : "Awaiting first receipt"}
          </span>
          <h2>Preference model</h2>
          <div className="profile-stats">
            <div><strong>{p.associations.length}</strong><span>Associations</span></div>
            <div><strong>{p.brandPreferences?.length || 0}</strong><span>Brand preferences</span></div>
          </div>
          {p.semantic?.summary ? (
            <details className="profile-model-summary">
              <summary>Model summary</summary>
              <p>{p.semantic.summary}</p>
            </details>
          ) : !p.summary.receiptCount && <p>Add a receipt to start learning.</p>}
          {p.learning.status === "FAILED" && (
            <p className="fine">
              Purchases saved.
              <button
                className="text-link"
                onClick={() => action.mutate({ path: "rebuild" })}
              >
                Retry learning
              </button>
            </p>
          )}
        </div>
      </section>
      <TwinAnalytics profile={p} />
      <section>
        <div className="profile-section-title">
          <div>
            <h2>Favorite products</h2>
          </div>
          <Link className="icon-button" to="/preferences" aria-label="Manage preferences" title="Manage preferences">
            <SlidersHorizontal size={20} />
          </Link>
        </div>
        {p.favoriteProducts.length ? (
          <div className="favorite-grid">
            {p.favoriteProducts.map((f) => (
              <article className="favorite-product" key={f.id}>
                <div className="favorite-top">
                  <ProductIcon category={f.categoryId} />
                  <button
                    className="icon-button"
                    aria-label={`${f.explicit ? "Clear favorite" : "Favorite"} ${f.name}`}
                    aria-pressed={f.explicit}
                    disabled={action.isPending}
                    onClick={() =>
                      preference(f.id, f.explicit ? "CLEAR" : "PREFER")
                    }
                  >
                    <Heart
                      size={20}
                      fill={f.explicit ? "currentColor" : "none"}
                    />
                  </button>
                </div>
                <span className="fine">
                  {f.brand === "Not specified by source"
                    ? f.categoryId
                    : f.brand}
                </span>
                <h3>{f.name}</h3>
                <p className="fine">
                  {f.packageKnown === false
                    ? "Package not supplied"
                    : `${f.packageAmount} ${f.packageUnit}${f.multipack > 1 ? ` × ${f.multipack}` : ""}`}
                </p>
                <ProductOffer product={f} />
                <div className="favorite-evidence">
                  {f.explicit
                    ? "Saved favorite"
                    : `${f.purchaseCount} purchases`}
                  {f.lastPurchase && (
                    <span>
                      Last bought{" "}
                      {new Date(f.lastPurchase).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <div className="actions">
                  {f.brand !== "Not specified by source" && (
                    <button
                      className="text-link"
                      onClick={() =>
                        action.mutate({
                          path: "brand-preferences",
                          method: "PATCH",
                          body: {
                            categoryId: f.categoryId,
                            brandId: f.brandId,
                            remove: false,
                          },
                        })
                      }
                    >
                      Prefer this brand
                    </button>
                  )}
                  <button
                    className="text-link danger"
                    onClick={() => preference(f.id, "REJECT")}
                  >
                    Not for me
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="profile-empty">
            <Heart />
            <h3>No favorites yet</h3>
            <p>Confirm a receipt or save a product.</p>
          </div>
        )}
        {p.historicalProducts.length > 0 && (
          <details className="historical-products">
            <summary>
              Past purchases · no current offer (
              {p.historicalProducts.length})
            </summary>
            {p.historicalProducts.map((f) => (
              <p key={f.id}>
                {f.name} · {f.purchaseCount} purchases
              </p>
            ))}
          </details>
        )}
      </section>
      <div className="profile-columns">
        <section className="profile-panel">
          <div className="profile-section-title">
            <h2>
              <Store size={20} /> Favorite stores
            </h2>
          </div>
          {p.favoriteStores.length ? (
            p.favoriteStores.map((s, i) => (
              <div
                className="profile-store"
                key={s.storeId ?? `${s.name}-${i}`}
              >
                <div>
                  <strong>{s.name}</strong>
                  <p>
                    {s.purchaseCount} receipts
                    {s.explicit ? " · saved favorite" : ""}
                  </p>
                </div>
                {s.storeId && (
                  <button
                    className="icon-button"
                    aria-label={`${s.explicit ? "Remove" : "Save"} favorite store ${s.name}`}
                    onClick={() =>
                      action.mutate({
                        path: "favorite-stores",
                        method: "PATCH",
                        body: { storeId: s.storeId, remove: !!s.explicit },
                      })
                    }
                  >
                    <Heart
                      size={18}
                      fill={s.explicit ? "currentColor" : "none"}
                    />
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="muted">
              No stores yet.
            </p>
          )}
        </section>
        <section className="profile-panel">
          <h2>
            <Sparkles size={20} /> Associations
          </h2>
          {p.associations.length ? (
            p.associations.map((a) => (
              <div
                className="profile-association"
                key={`${a.intent}-${a.productId}-${a.source}`}
              >
                <div>
                  <strong>“{a.intent}”</strong>
                  <span>→ {a.productName}</span>
                  <small>
                    {a.source === "EXPLICIT"
                      ? "You chose"
                      : `${a.observations} receipts${a.source === "SEMANTIC_AI" ? " · AI pattern" : ""}`}
                  </small>
                </div>
                <button
                  className="text-link"
                  onClick={() => {
                    setIntent(a.intent);
                    api<Product>(`/products/${a.productId}`).then(setSelected);
                  }}
                >
                  Change
                </button>
                <button
                  className="text-link"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate({
                      path: "learned-associations",
                      method: "PATCH",
                      body: {
                        intent: a.intent,
                        productId: a.productId,
                        blocked: true,
                      },
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))
          ) : (
            <p className="fine">
              No associations yet.
            </p>
          )}
        </section>
      </div>
      <section className="profile-panel profile-edit">
        <h2>Edit preferences</h2>
        {p.brandPreferences?.map((b) => (
          <div className="confirmed-line" key={b.categoryId}>
            <span>
              {b.categoryId} → {b.brand}
            </span>
            <button
              className="text-link"
              onClick={() =>
                action.mutate({
                  path: "brand-preferences",
                  method: "PATCH",
                  body: { ...b, remove: true },
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <ProductPicker
          value={selected?.id || null}
          onChange={setSelected}
          label="Choose a product"
        />
        <label>
          Shopping shortcut{" "}
          <input
            value={intent}
            maxLength={100}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="e.g. my breakfast"
          />
        </label>
        <div className="actions">
          <button
            className="button secondary"
            disabled={!selected || action.isPending}
            onClick={() => preference(selected!.id, "PREFER")}
          >
            Save favorite
          </button>
          <button
            className="button"
            disabled={!selected || !intent.trim() || action.isPending}
            onClick={() =>
              action.mutate({
                path: "learned-associations",
                method: "PATCH",
                body: { intent, productId: selected!.id, blocked: false },
              })
            }
          >
            Save association
          </button>
        </div>
      </section>
      {action.error && <ErrorState error={action.error} />}
      <section className="profile-privacy">
        <ShieldCheck />
        <div>
          <h3>Data & privacy</h3>
          <div className="actions">
            <Link to="/receipts">Review or delete a receipt</Link>
            <Link to="/settings">Dietary preferences & privacy</Link>
            <button
              className="text-link"
              onClick={() => {
                if (
                  window.confirm(
                    "Reset your Twin? Receipts stay in history and older receipts stop influencing recommendations.",
                  )
                )
                  action.mutate({ path: "reset" });
              }}
            >
              Reset my Twin
            </button>
            <button
              className="text-link danger"
              onClick={() => {
                if (
                  window.confirm(
                    "Permanently delete your receipts and purchase history, and reset your Twin?",
                  )
                )
                  action.mutate({ path: "purchase-history", method: "DELETE" });
              }}
            >
              Delete purchase history
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
