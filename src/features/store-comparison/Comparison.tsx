import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate, Link } from "react-router-dom";
import { List, Map as MapIcon, MapPin, Sparkles } from "lucide-react";
import { api } from "../../api/client";
import type {
  Comparison as ComparisonData,
  ShoppingSession,
  Basket,
} from "../../types";
import { money, packageLabel, date } from "../../utils/format";
import {
  PageTitle,
  Loading,
  ErrorState,
  Empty,
  Notice,
  CoverageBadge,
  ProductIcon,
} from "../../components/ui";
import { ShoppingMap } from "../map/ShoppingMap";
import { MapBottomSheet } from "../map/MapBottomSheet";
import { StoreResultsList } from "./StoreResultsList";
export default function Comparison() {
  const { id, listId, storeId } = useParams();
  const nav = useNavigate(),
    qc = useQueryClient();
  const [selected, setSelected] = useState<number | null>(
      storeId ? Number(storeId) : null,
    ),
    [detail, setDetail] = useState(!!storeId),
    [mode, setMode] = useState<"list" | "map">("map");
  const key = ["comparison", id || "list-" + listId];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<ComparisonData>(
        id ? "/comparisons/" + id : "/shopping-lists/" + listId + "/comparison",
      ),
  });
  useEffect(() => {
    if (q.data && !selected) setSelected(q.data.baskets[0]?.store.id ?? null);
  }, [q.data, selected]);
  useEffect(() => {
    setDetail(!!storeId);
    if (storeId) setSelected(Number(storeId));
  }, [storeId]);
  const recalc = useMutation({
    mutationFn: ({
      itemId,
      productId,
    }: {
      itemId: number;
      productId: number;
    }) =>
      api<ComparisonData>(
        "/comparisons/" + q.data!.id + "/recalculate",
        "POST",
        { itemId, productId },
      ),
    onSuccess: (c) => qc.setQueryData(key, c),
  });
  const start = useMutation({
    mutationFn: () =>
      api<ShoppingSession>("/shopping-sessions", "POST", {
        listId: q.data!.shoppingList.id,
        storeId: selected,
      }),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      nav("/shopping/session/" + s.id);
    },
  });
  if (q.error)
    return (
      <div className="narrow">
        <ErrorState
          error={
            new Error(
              "Couldn't load your results. Try again or adjust your search.",
            )
          }
          retry={() => q.refetch()}
        />
        <Link
          className="button secondary"
          to={"/shopping/" + listId + "/preferences"}
        >
          Change search
        </Link>
      </div>
    );
  if (!q.data) return <Loading label="Comparing nearby baskets…" />;
  const c = q.data,
    basket = c.baskets.find((b) => b.store.id === selected),
    root = "/shopping/" + c.shoppingList.id;
  const open = () => {
    setDetail(true);
    nav(root + "/stores/" + selected);
  };
  return (
    <div className="comparison-page">
      <div className="results-heading">
        <div>
          <Link className="back-link" to={root + "/review"}>
            ← Your basket
          </Link>
          <p className="journey-step">
            {c.shoppingList.items.length} ITEMS · WITHIN {c.radiusKm} KM
          </p>
          <h1>Your basket. Better nearby.</h1>
        </div>
        <Link className="button secondary" to={root + "/preferences"}>
          Adjust filters
        </Link>
      </div>
      {c.quoteWarnings?.map(w=><Notice key={w}>{w}</Notice>)}
      {c.bestTotal != null ? (
        <div className="value-strip">
          <div>
            <span className="fine">Best complete basket from</span>
            <strong>{money(c.bestTotal)}</strong>
          </div>
          {c.savings != null && c.savings > 0 && (
            <div className="saving-stat">
              <strong>{money(c.savings)} saved</strong>
              <span>
                vs {c.baselineStore?.name} · same products & quantities
              </span>
            </div>
          )}
          <span className="fine">{c.baskets.some(b => !b.store.synthetic) ? "Source prices · stock not verified" : "Demo prices · stock may vary"}</span>
        </div>
      ) : (
        <Notice>
          No complete baskets yet. Partial matches are shown below. Try a wider
          area or more stores.
        </Notice>
      )}
      <div className="comparison-toolbar">
        <span>{c.baskets.length} nearby stores · straight-line distances</span>
        <div className="view-toggle">
          <button
            className={mode === "list" ? "active" : ""}
            onClick={() => setMode("list")}
          >
            <List size={16} />
            List
          </button>
          <button
            className={mode === "map" ? "active" : ""}
            onClick={() => setMode("map")}
          >
            <MapIcon size={16} />
            Map
          </button>
        </div>
      </div>
      {c.baskets.length ? (
        <div className={"comparison-layout mode-" + mode}>
          <StoreResultsList
            baskets={c.baskets}
            selectedId={selected}
            onSelect={setSelected}
            onDetails={(store) => {
              setSelected(store);
              setDetail(true);
              nav(root + "/stores/" + store);
            }}
          />
          <div className="map-column">
            <ShoppingMap
              baskets={c.baskets}
              selectedId={selected}
              onSelect={setSelected}
              onDetails={open}
              center={[c.latitude, c.longitude]}
            />
            {basket && (
              <button className="map-selected-card" onClick={open}>
                <strong>{basket.store.name}</strong>
                <span>
                  {money(basket.total ?? basket.knownSubtotal)}{" "}
                  {basket.total == null ? "· partial subtotal" : ""}
                </span>
                <span className="text-link">View basket ↑</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <Empty title="Let's look a little further">
          <p>No stores match this search.</p>
          <Link className="button" to={root + "/preferences"}>
            Change area or stores
          </Link>
        </Empty>
      )}
      <p className="fine comparison-footnote">
        Complete pricing does not guarantee shelf stock. Deposits included;
        conditional offers excluded.
      </p>
      {detail && basket && (
        <MapBottomSheet
          title={basket.store.name}
          onClose={() => {
            setDetail(false);
            nav(root + "/results");
          }}
        >
          <BasketDetails
            basket={basket}
            disabled={recalc.isPending || start.isPending}
            onSelect={(itemId, productId) =>
              recalc.mutate({ itemId, productId })
            }
          />
          {(recalc.error || start.error) && (
            <ErrorState error={recalc.error || start.error} />
          )}
          <button
            className="button wide"
            disabled={start.isPending || recalc.isPending}
            onClick={() => start.mutate()}
          >
            Shop at this store
          </button>
          <button className="text-link" onClick={() => nav(root + "/results")}>
            Back to results
          </button>
        </MapBottomSheet>
      )}
    </div>
  );
}
export function BasketDetails({
  basket,
  disabled,
  onSelect,
}: {
  basket: Basket;
  disabled: boolean;
  onSelect: (item: number, product: number) => void;
}) {
  return (
    <>
      <CoverageBadge coverage={basket.coverage} />
      <p className="muted">
        {basket.store.address} · {basket.store.distanceKm.toFixed(1)} km
        straight-line
      </p>
      <Notice>
        {basket.stockCertainty}{" "}
        {basket.store.synthetic
          ? "This store, its prices and stock scenarios are synthetic demo data."
          : ""}
      </Notice>
      <div className="basket-lines">
        {basket.lines.map((l) => (
          <div key={l.itemId} className="basket-line">
            <div className="horizontal">
              <ProductIcon category={l.product?.categoryId} />
              <div className="grow">
                <p className="fine">Your list: {l.rawText}</p>
                <h3>{l.product?.name || "No product selected"}</h3>
                {l.product && (
                  <span className="fine">
                    {l.product.brand} · {packageLabel(l.product)}
                  </span>
                )}
              </div>
              <strong>
                {l.lineTotal == null ? "Unknown" : money(l.lineTotal)}
              </strong>
            </div>
            <p className="fine">
              {l.packages || "?"} {l.variableWeight ? l.product?.packageUnit.toLowerCase() : "package(s)"} × {money(l.unitPrice)}
              {l.deposit > 0 ? ` + ${money(l.deposit)} deposit` : ""} ·{" "}
              {l.priceStatus.toLowerCase()}
            </p>
            {l.alternatives.length > 1 && (
              <label>
                Change product
                <select
                  aria-label={`Alternative for ${l.intent}`}
                  disabled={disabled}
                  value={l.product?.id || ""}
                  onChange={(e) => onSelect(l.itemId, Number(e.target.value))}
                >
                  {l.alternatives.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <details>
              <summary>Why this product & price?</summary>
              <p>{l.explanation}</p>
              <p className="fine">
                Match confidence: {Math.round(l.matchConfidence * 100)}%
                (heuristic). Source: {l.sourceUrl?.startsWith("https://") ? <a href={l.sourceUrl} target="_blank" rel="noreferrer">{l.source}</a> : l.source || "none"} · observed{" "}
                {date(l.observedAt)} · valid until {date(l.validUntil)}.
              </p>
              <p className="fine">
                Availability: {l.availability.toLowerCase()}.{" "}
                {l.synthetic ? "Synthetic observation." : ""}
              </p>
            </details>
          </div>
        ))}
      </div>
      <div className="basket-total">
        <span>
          {basket.total == null ? "Known subtotal" : "Payable basket total"}
        </span>
        <strong>{money(basket.total ?? basket.knownSubtotal)}</strong>
      </div>
      <p className="fine">
        Includes {money(basket.depositTotal)} in deposits. Confirmed-price
        subtotal: {money(basket.confirmedSubtotal)}. {basket.priceFreshness}.
      </p>
    </>
  );
}
