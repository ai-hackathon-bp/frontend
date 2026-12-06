import type { Product } from "../types";
import { money } from "../utils/format";
import "./ProductOffer.css";
export function ProductOfferDetails({ product }: { product: Product }) {
  const o = product.currentOffer;
  if (!o) return <p className="fine">No current verified offer.</p>;
  return <div className="product-offer-details">
    <p>{o.conditions || "No membership required."}</p>
    <p>Checked {new Date(o.observedAt).toLocaleString()} · valid until {new Date(o.validUntil).toLocaleString()}</p>
    {!o.comparisonEligible && <p>Verify the price at your selected shop. Delivery and deposits may be extra.</p>}
    <a href={o.sourceUrl.startsWith("https://") ? o.sourceUrl : undefined} target="_blank" rel="noreferrer">{o.sourceId} source</a>
  </div>;
}
export function ProductOffer({ product, showDetails = true }: { product: Product; showDetails?: boolean }) {
  const o = product.currentOffer;
  if (!o)
    return (
      <p className="fine">No current verified offer. Kept in your history.</p>
    );
  const scope =
    o.priceScope === "PHYSICAL_STORE"
      ? "In-store quote"
      : o.priceScope === "ONLINE_STORE"
        ? "Online price"
        : o.priceScope === "RETAIL_CHAIN"
          ? "Chain minimum"
          : "Regional promotion";
  return (
    <div className="product-offer">
      <strong>
        {money(o.amount)}
        {o.deposit > 0 && <small> + {money(o.deposit)} deposit</small>}
      </strong>
      <span>
        {o.retailer} · {scope}
        {o.synthetic ? " · synthetic demo" : ""}
      </span>
      {showDetails && <details>
        <summary>Price details</summary>
        <ProductOfferDetails product={product} />
      </details>}
    </div>
  );
}
