import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate, Link } from "react-router-dom";
import { List, Map as MapIcon, MapPin, ShoppingBasket, SlidersHorizontal, ArrowLeft, Info, TrendingDown } from "lucide-react";
import { api } from "../../api/client";
import type {
  Comparison as ComparisonData,
  ShoppingSession,
  Basket,
} from "../../types";
import { money, packageLabel, date } from "../../utils/format";
import {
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
import "./comparison.css";
import { useComparisonSearch } from "./useComparisonSearch";
export default function Comparison() {
  const { id, listId, storeId } = useParams();
  const nav = useNavigate(),
    qc = useQueryClient();
  const [selected, setSelected] = useState<number | null>(
      storeId ? Number(storeId) : null,
    ),
    [detail, setDetail] = useState(!!storeId),
    [mode, setMode] = useState<"list" | "map">("map");
  const [selectionChange, setSelectionChange] = useState(0);
  function selectStore(store: number) {
    setSelected(store);
    setSelectionChange(n => n + 1);
  }
  const key = ["comparison", id || "list-" + listId];
  const search = useComparisonSearch(listId);
  const q = useQuery({
    enabled: !search.active, staleTime: 300000,
    queryKey: key,
    queryFn: () =>
      api<ComparisonData>(
        id ? "/comparisons/" + id : "/shopping-lists/" + listId + "/comparison",
      ),
  });
  const data = search.data || q.data;
  useEffect(() => {
    if (data && !selected) setSelected(data.baskets[0]?.store.id ?? null);
  }, [data, selected]);
  useEffect(() => {
    setDetail(!!storeId);
    if (storeId) setSelected(Number(storeId));
  }, [storeId]);
  const recalc = useMutation({
    mutationFn: ({
      itemId,
      productId, action = "ACCEPT",
    }: {
      itemId: number;
      productId: number; action?: "ACCEPT" | "REJECT";
    }) =>
      api<ComparisonData>(
        "/comparisons/" + data!.id + "/store-choice",
        "POST",
        { itemId, productId, storeId: selected, action },
      ),
    onSuccess: (c) => qc.setQueryData(key, c),
  });
  const start = useMutation({
    mutationFn: () =>
      api<ShoppingSession>("/shopping-sessions", "POST", {
        listId: data!.shoppingList.id,
        storeId: selected,
      }),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      nav("/shopping/session/" + s.id);
    },
  });
  if (!search.active && q.error)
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
  if (!data) return <Loading layout="comparison" label="Comparing nearby baskets…" />;
  const c = data,
    basket = c.baskets.find((b) => b.store.id === selected),
    root = "/shopping/" + c.shoppingList.id;
  return (
    <div className="comparison-page">
      <div className="results-heading">
        <div className="results-title-row">
          <Link className="icon-button results-back" to={root + "/review"} aria-label="Your basket" title="Your basket"><ArrowLeft size={20}/></Link>
          <div><span className="results-eyebrow">SHOPPING TWIN / DISCOVER</span><h1>Good deals, nearby.</h1></div>
        </div>
        <div className="search-summary">
          <span title="Shopping list"><ShoppingBasket size={16}/>{c.shoppingList.items.length}<span className="sr-only"> items</span></span>
          <span title="Search radius"><MapPin size={16}/>{c.radiusKm} km</span>
          <Link className="icon-button" to={root + "/preferences"} aria-label="Adjust filters" title="Adjust filters"><SlidersHorizontal size={19}/></Link>
        </div>
      </div>
      {c.quoteWarnings?.length ? <details className="results-warnings"><summary><Info size={15}/> Source updates ({c.quoteWarnings.length})</summary>{c.quoteWarnings.map(w => <p key={w}>{w}</p>)}</details> : null}
      <div className="comparison-toolbar">
        <div className="results-count"><span className="results-live-dot"/><strong>{c.baskets.length} shops</strong><span>{search.busy ? "Comparing…" : search.error ? "Search interrupted" : "in your area"}</span></div>
        {c.savings != null && c.savings > 0 && <span className="results-saving" title="Same products and quantities, compared with the most expensive complete verified basket"><TrendingDown size={15}/>{money(c.savings)} saved</span>}
        <div className="view-toggle" aria-label="Results view">
          <button className={mode === "list" ? "active" : ""} aria-label="List" title="List view" aria-pressed={mode === "list"} onClick={() => setMode("list")}><List size={18}/></button>
          <button className={mode === "map" ? "active" : ""} aria-label="Map" title="Map view" aria-pressed={mode === "map"} onClick={() => setMode("map")}><MapIcon size={18}/></button>
        </div>
      </div>
      {search.error && <ErrorState error={search.error} retry={search.retry}/>}
      {c.baskets.length || search.active ? (
        <div className={"comparison-layout mode-" + mode}>
          <StoreResultsList
            loading={search.busy}
            viewMode={mode}
            selectionChange={selectionChange}
            baskets={c.baskets}
            selectedId={selected}
            onSelect={selectStore}
            onDetails={(store) => {
              setSelected(store);
              setDetail(true);
              if (!search.active) nav(root + "/stores/" + store);
            }}
          />
          <div className="map-column">
            <ShoppingMap
              baskets={c.baskets}
              selectedId={selected}
              onSelect={selectStore}
              center={[c.latitude, c.longitude]}
              radiusKm={c.radiusKm}
            />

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
      <div className="comparison-footnote"><span>~ estimated · availability not guaranteed</span><details><summary aria-label="About these prices" title="About these prices"><Info size={16}/></summary><p>Prices are per basket. Distance is straight-line. Partial totals exclude unpriced items. Check final prices and stock in store.{c.baskets.some(b => b.depositUnconfirmed) ? " Additional return deposits may apply." : " Known deposits included."}</p></details></div>
      {detail && basket && (
        <MapBottomSheet
          title={basket.store.name}
          onClose={() => {
            setDetail(false);
            if (!search.active) nav(root + "/results");
          }}
        >
          <BasketDetails
            basket={basket}
            disabled={search.active || recalc.isPending || start.isPending}
            onSelect={(itemId, productId) => recalc.mutate({ itemId, productId })}
            onReject={(itemId, productId) => recalc.mutate({ itemId, productId, action:"REJECT" })}
          />
          {(recalc.error || start.error) && (
            <ErrorState error={recalc.error || start.error} />
          )}
          <button
            className="button wide"
            disabled={search.active || start.isPending || recalc.isPending}
            onClick={() => start.mutate()}
          >
            Shop at this store
          </button>
          <button className="text-link" onClick={() => {setDetail(false); if (!search.active) nav(root + "/results");}}>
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
  onSelect, onReject,
}: {
  basket: Basket;
  disabled: boolean;
  onSelect: (item: number, product: number) => void;
  onReject?: (item: number, product: number) => void;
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
                {l.priceStatus === "ESTIMATED" ? "~" : ""}{l.lineTotal == null ? "Unknown" : money(l.lineTotal)}
              </strong>
            </div>
            {l.preferredProduct && l.matchType !== "EXACT_PRODUCT" && <p className="fine">Your usual choice: {l.preferredProduct.name}. Suggested option: {l.product?.name || "no priced compatible alternative"}.</p>}
            {l.assortmentUnconfirmed && <p className="notice">Suggested for your list · availability at this shop is unconfirmed.</p>}
            {l.product && l.matchType !== "EXACT_PRODUCT" && <div className="actions"><button className="button secondary small" disabled={disabled || l.accepted} onClick={()=>onSelect(l.itemId,l.product!.id)}>{l.accepted ? "Alternative accepted" : "Accept this alternative"}</button><button className="text-link" disabled={disabled} onClick={()=>onReject?.(l.itemId,l.product!.id)}>Reject and recalculate</button></div>}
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
                      {p.name} {l.storeAlternatives?.find(a=>a.productId===p.id)?.priceStatus === "ESTIMATED" ? "~" : ""}{l.storeAlternatives?.find(a=>a.productId===p.id)?.lineTotal != null ? money(l.storeAlternatives.find(a=>a.productId===p.id)!.lineTotal) : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <details>
              <summary>Why this product & price?</summary>
              <p>{l.explanation}</p>
              <p className="fine">
                Compatibility: {l.compatibilityScore ?? 0}/100. Price evidence score: {Math.round((l.priceConfidence ?? 0) * 100)}/100 (heuristic). Source: {l.sourceUrl?.startsWith("https://") ? <a href={l.sourceUrl} target="_blank" rel="noreferrer">{l.source}</a> : l.source || "none"} · observed{" "}
                {date(l.observedAt)} · valid until {date(l.validUntil)}.
              </p>
              {l.priceStatus === "ESTIMATED" && <p className="fine">{l.planningEstimate ? `Planning estimate from ${l.referenceOfferKeys?.length ?? 0} retailer price references, adjusted where comparable shop prices exist.` : `Estimated from ${l.estimateMethod?.toLowerCase().replaceAll("_"," ")} · ${l.evidenceIds?.length ?? 0} observations.`} Range: {money(l.priceLow)}–{money(l.priceHigh)}. This is not a verified store price.{l.depositUnconfirmed ? " Return deposit is unknown and may be added." : ""}</p>}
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
          {basket.total == null ? "Known subtotal" : basket.estimatedPriceItems ? "Estimated basket total" : "Verified basket total"}
        </span>
        <strong>{basket.estimatedPriceItems ? "~" : ""}{money(basket.total ?? (basket.pricedItems > 0 ? basket.knownSubtotal : null))}</strong>
      </div>
      <p className="fine">
        Includes {money(basket.depositTotal)} in known deposits.{basket.depositUnconfirmed ? " Additional return deposits may apply." : ""} Verified subtotal: {money(basket.verifiedSubtotal ?? basket.confirmedSubtotal)}. Estimated subtotal: {money(basket.estimatedSubtotal ?? 0)}. {basket.priceFreshness}.
      </p>
    </>
  );
}
