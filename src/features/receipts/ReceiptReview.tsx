import { useState } from "react";
import { useQuery, useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { Check, Plus, Trash2, Sparkles } from "lucide-react";
import { api } from "../../api/client";
import type {
  Receipt,
  ReceiptItem,
  Product,
  ShoppingSession,
} from "../../types";
import { PageTitle, Loading, ErrorState, Notice } from "../../components/ui";
import { money, date } from "../../utils/format";
type ReceiptEdit = Pick<Receipt, "version" | "storeName" | "storeId" | "purchasedAt" | "total" | "items">;
type ReceiptSave = { confirm: boolean; review: ReceiptEdit };
const receiptMoney = new Intl.NumberFormat("hu-HU", { style: "currency", currency: "HUF", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export default function ReceiptReview() {
  const { id } = useParams();
  return <ReceiptPage key={id} id={id} />;
}
function ReceiptPage({ id }: { id: string | undefined }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async ({ confirm, review }: ReceiptSave) => {
      const saved = await api<Receipt>(`/receipts/${id}`, "PATCH", review);
      qc.setQueryData(["receipt", String(id)], saved);
      if (confirm)
        return api<Receipt>(`/receipts/${id}/confirm`, "POST", {
          confirmed: true,
          version: saved.version,
        });
      return saved;
    },
    onSuccess: (d) => {
      qc.setQueryData(["receipt", String(id)], d);
      qc.invalidateQueries({ queryKey: ["twin"] });
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const q = useQuery({
    queryKey: ["receipt", id],
    queryFn: () => api<Receipt>(`/receipts/${id}`),
  });
  return q.data ? (
    <ReceiptEditor key={`${q.data.id}-${q.data.version}`} receipt={q.data} save={save} />
  ) : q.error ? (
    <ErrorState error={q.error} retry={() => q.refetch()} />
  ) : (
    <Loading />
  );
}
export function ProductPicker({
  value,
  onChange,
  label,
}: {
  value: number | null;
  onChange: (p: Product | null) => void;
  label: string;
}) {
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["catalog", search],
    queryFn: () =>
      api<Product[]>(`/products/search?q=${encodeURIComponent(search)}`),
  });
  return (
    <label>
      {label}
      <input
        aria-label={`${label} search`}
        placeholder="Search catalog…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select
        aria-label={label}
        value={value ?? ""}
        onChange={(e) =>
          onChange(q.data?.find((p) => p.id === Number(e.target.value)) || null)
        }
      >
        <option value="">Unknown product</option>
        {value && !q.data?.some((p) => p.id === value) && (
          <option value={value}>Selected product #{value}</option>
        )}
        {q.data?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.currentOffer
              ? ` · ${money(p.currentOffer.amount)} · ${p.currentOffer.retailer} (${p.currentOffer.priceScope.toLowerCase().replaceAll("_", " ")})`
              : ""}
          </option>
        ))}
      </select>
      {q.error && (
        <span className="fine">
          Catalog unavailable; retry by changing your search.
        </span>
      )}
    </label>
  );
}
function ReceiptEditor({ receipt: r, save }: {
  receipt: Receipt;
  save: UseMutationResult<Receipt, Error, ReceiptSave>;
}) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const loc = useLocation();
  const [items, setItems] = useState<ReceiptItem[]>(r.items);
  const [name, setName] = useState(r.storeName);
  const [total, setTotal] = useState(r.total);
  const [purchased, setPurchased] = useState(
    new Date(r.purchasedAt).toISOString().slice(0, 16),
  );
  const [confirmed, setConfirmed] = useState(false);
  const reviewedCents = items.reduce((sum, line) => sum + Math.round(Number(line.lineTotal) * 100), 0);
  const differenceCents = Math.abs(Math.round(Number(total) * 100) - reviewedCents);
  const totalsMatch = Number.isFinite(differenceCents) && differenceCents <= 100;
  const session = useQuery({
    queryKey: ["session", String(r.sessionId)],
    queryFn: () => api<ShoppingSession>(`/shopping-sessions/${r.sessionId}`),
    enabled: !!r.sessionId,
  });
  const patch = (index: number, p: Partial<ReceiptItem>) =>
    setItems(items.map((l, i) => (i === index ? { ...l, ...p } : l)));
  const body = () => ({
    version: r.version,
    storeName: name,
    storeId: r.storeId,
    purchasedAt: new Date(purchased + "Z").toISOString(),
    total,
    items,
  });
  const remove = useMutation({
    mutationFn: () => api(`/receipts/${r.id}`, "DELETE"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: ["twin"] });
      nav("/receipts");
    },
  });
  const reopen = useMutation({
    mutationFn: () =>
      api<Receipt>(`/receipts/${r.id}/reopen`, "POST", { version: r.version }),
    onSuccess: (d) => {
      qc.setQueryData(["receipt", String(r.id)], d);
      qc.invalidateQueries({ queryKey: ["twin"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["receipts"] });
    },
  });
  return (
    <div className="narrow">
      <PageTitle
        eyebrow={
          r.status === "CONFIRMED" ? (r.confirmationMode === "AUTOMATIC" ? "SAVED AUTOMATICALLY" : "PURCHASE CONFIRMED") : "RECEIPT REVIEW"
        }
        title={
          r.status === "CONFIRMED"
            ? (r.confirmationMode === "AUTOMATIC" ? "Receipt saved." : "Your shopping preferences have been updated.")
            : "What did you actually buy?"
        }
      >
        {r.status === "CONFIRMED"
          ? `${r.storeName} · ${date(r.purchasedAt)}`
          : "Check the products, quantities, totals, and matches before confirming."}
      </PageTitle>
      {(loc.state?.duplicate || r.duplicate) && (
        <Notice>
          This receipt is already saved. It will never update your preferences
          twice.
        </Notice>
      )}
      {loc.state?.more > 0 && (
        <Notice>
          {loc.state.more} more {loc.state.more === 1 ? "receipt" : "receipts"} saved in{" "}
          <Link to="/receipts">your receipts</Link>.
        </Notice>
      )}
      {r.warning && <Notice>{r.warning}</Notice>}
      {r.status === "CONFIRMED" ? (
        <>
          <div className="panel confirmation-panel">
            <span className="success-icon">
              <Check size={34} />
            </span>
            <h2>{r.confirmationMode === "AUTOMATIC" ? "Your twin is up to date." : "One more shop. A little more you."}</h2>
            <p className="muted">
              Next time, we’ll have a better idea of the products you usually
              buy.
            </p>
            {r.items.map((i) => (
              <div className="confirmed-line" key={i.id}>
                <span>{i.productName || i.rawDescription}</span>
                <span>
                  {i.quantity} × {money(i.unitPrice)}
                </span>
                <strong>{money(i.lineTotal)}</strong>
              </div>
            ))}
            <div className="basket-total">
              <span>Receipt total</span>
              <strong>{money(r.total)}</strong>
            </div>
            <div className="actions">
              <Link className="button" to="/twin">
                <Sparkles size={18} />
                My shopping preferences
              </Link>
              <Link className="button secondary" to="/receipts/new">
                Add another receipt
              </Link>
              {r.confirmationMode !== "AUTOMATIC" && <button
                type="button"
                className="button secondary"
                disabled={reopen.isPending}
                onClick={() => reopen.mutate()}
              >
                Correct this receipt
              </button>}
            </div>
            {r.confirmationMode !== "AUTOMATIC" && <p className="fine">
              Correcting a receipt removes its learning evidence until you
              review and confirm it again.
            </p>}
            {reopen.error && <ErrorState error={reopen.error} />}
          </div>
          <Link className="text-link" to="/shopping/new">
            Start a new shopping list
          </Link>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (totalsMatch) save.mutate({ confirm: true, review: body() });
          }}
        >
          <div className="panel form-grid">
            <label>
              Store name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Purchase date & time (UTC)
              <input
                type="datetime-local"
                required
                value={purchased}
                onChange={(e) => setPurchased(e.target.value)}
              />
            </label>
            <label>
              Receipt total (HUF)
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={total}
                onChange={(e) => setTotal(Number(e.target.value))}
              />
            </label>
            <p className="fine">
              Only reviewed purchase matches update long-term preferences.
              Unknown items remain unresolved.
            </p>
          </div>
          {items.map((l, index) => (
            <div className="panel receipt-edit-line" key={index}>
              <div className="section-heading">
                <h3>Receipt line {index + 1}</h3>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Remove receipt line ${index + 1}`}
                  onClick={() => setItems(items.filter((_, i) => i !== index))}
                >
                  <Trash2 size={18} />
                </button>
              </div>
              <div className="form-grid">
                <label>
                  Printed description
                  <input
                    required
                    value={l.rawDescription}
                    onChange={(e) =>
                      patch(index, { rawDescription: e.target.value })
                    }
                  />
                </label>
                <ProductPicker
                  value={l.productId}
                  label={`Purchased product ${index + 1}`}
                  onChange={(p) =>
                    patch(index, {
                      productId: p?.id || null,
                      matchStatus: p
                        ? l.sessionItemId
                          ? "SUBSTITUTION"
                          : "UNPLANNED_PURCHASE"
                        : "UNKNOWN",
                    })
                  }
                />
                <label>
                  Quantity
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    value={l.quantity}
                    onChange={(e) =>
                      patch(index, { quantity: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Unit price (HUF)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={l.unitPrice ?? ""}
                    onChange={(e) =>
                      patch(index, {
                        unitPrice:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Line total (HUF)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={l.lineTotal}
                    onChange={(e) =>
                      patch(index, { lineTotal: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Planned item
                  <select
                    value={l.sessionItemId ?? ""}
                    onChange={(e) =>
                      patch(index, {
                        sessionItemId: e.target.value
                          ? Number(e.target.value)
                          : null,
                        matchStatus: e.target.value
                          ? "SUBSTITUTION"
                          : "UNPLANNED_PURCHASE",
                      })
                    }
                  >
                    <option value="">
                      Unplanned purchase / historical receipt
                    </option>
                    {session.data?.items.map((i) => (
                      <option value={i.id} key={i.id}>
                        {i.intent} · {i.productName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="span-2">
                  Reconciliation result
                  <select
                    aria-label={`Match status ${index + 1}`}
                    value={l.matchStatus}
                    onChange={(e) =>
                      patch(index, { matchStatus: e.target.value })
                    }
                  >
                    {[
                      "EXACT_MATCH",
                      "EQUIVALENT_PRODUCT",
                      "SUBSTITUTION",
                      "UNPLANNED_PURCHASE",
                      "NOT_PURCHASED",
                      "UNKNOWN",
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s.replaceAll("_", " ").toLowerCase()}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="button secondary"
            onClick={() =>
              setItems([
                ...items,
                {
                  rawDescription: "",
                  productId: null,
                  quantity: 1,
                  unitPrice: null,
                  lineTotal: 0,
                  barcode: null,
                  sessionItemId: null,
                  matchStatus: "UNKNOWN",
                },
              ])
            }
          >
            <Plus size={17} />
            Add receipt line
          </button>
          {r.notPurchased.length > 0 && (
            <div className="notice">
              <span>
                Not yet matched:{" "}
                {r.notPurchased.map((i) => i.intent).join(", ")}. These are
                marked not purchased for this receipt; no preference penalty is
                applied.
              </span>
            </div>
          )}
          <div className="panel confirm-box">
            <div className="basket-total">
              <span>Reviewed lines</span>
              <strong>
                {receiptMoney.format(reviewedCents / 100)}
              </strong>
            </div>
            {!totalsMatch && (
              <div className="notice" role="alert">
                <span>
                  Receipt total: {receiptMoney.format(total)}. Reviewed lines: {receiptMoney.format(reviewedCents / 100)}.
                  {" "}Difference: {receiptMoney.format(differenceCents / 100)}. Check the printed receipt and correct the receipt total or line totals before confirming.
                  {" "}Up to 1 Ft difference is allowed for rounding. You can still save this review.
                </span>
              </div>
            )}
            <label className="checkbox-row">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I reviewed these purchases and reconciliation matches.
            </label>
            <div className="actions">
              <button
                className="button"
                disabled={!confirmed || !items.length || !totalsMatch || save.isPending}
              >
                Confirm receipt
              </button>
              <button
                className="button secondary"
                type="button"
                disabled={!items.length || save.isPending}
                onClick={() => save.mutate({ confirm: false, review: body() })}
              >
                Save review
              </button>
            </div>
          </div>
        </form>
      )}
      {(save.error || remove.error) && (
        <ErrorState error={save.error || remove.error} />
      )}
      <details className="receipt-privacy">
        <summary>Receipt image & privacy</summary>
        {r.fileId && (
          <>
            <img
              className="receipt-image"
              src={`/api/v1/uploads/${r.fileId}`}
              alt="Private uploaded receipt"
            />
            <button
              className="button secondary small"
              onClick={async () => {
                await api(`/uploads/${r.fileId}`, "DELETE");
                qc.invalidateQueries({ queryKey: ["receipt", String(r.id)] });
              }}
            >
              Delete raw image
            </button>
          </>
        )}
        <p className="fine">
          Provider: {r.provider}.{" "}
          {r.provider?.startsWith("openrouter/")
            ? "This receipt was processed by DeepSeek through OpenRouter; provider retention policies apply."
            : "This receipt used the provider shown here."}
          Deleting a receipt removes its purchase evidence and recalculates
          inferred preferences.
        </p>
        <button
          className="text-link danger"
          disabled={remove.isPending}
          onClick={() => {
            if (
              window.confirm(
                "Delete this receipt and remove its learning evidence?",
              )
            )
              remove.mutate();
          }}
        >
          Delete receipt and evidence
        </button>
      </details>
    </div>
  );
}
