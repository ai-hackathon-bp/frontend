import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { ShoppingList, Product } from "../../types";
import {
  Loading,
  ErrorState,
  PageTitle,
  ProductIcon,
} from "../../components/ui";
import { ProductOffer } from "../../components/ProductOffer";
import { editBody } from "./Review";
export default function MatchedProducts() {
  const { id } = useParams(),
    qc = useQueryClient();
  const q = useQuery({
    queryKey: ["list", id],
    queryFn: () => api<ShoppingList>(`/shopping-lists/${id}`),
  });
  const change = useMutation({
    mutationFn: async ({
      index,
      product,
    }: {
      index: number;
      product: Product;
    }) => {
      const list = q.data!;
      await api(
        `/shopping-lists/${id}`,
        "PATCH",
        editBody(
          list,
          list.items.map((item, i) =>
            i === index ? { ...item, productId: product.id } : item,
          ),
        ),
      );
      return api<ShoppingList>(
        `/shopping-lists/${id}/resolve-products`,
        "POST",
      );
    },
    onSuccess: (d) => qc.setQueryData(["list", id], d),
  });
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return (
    <div className="narrow">
      <Link className="back-link" to={`/shopping/${id}/review`}>
        ← Edit your list
      </Link>
      <p className="journey-step">02 / YOUR PRODUCTS</p>
      <PageTitle
        eyebrow="A MATCH FOR YOUR SHOP"
        title="Your products, with prices"
      >
        Check these suggestions before comparing nearby shops.
      </PageTitle>
      {q.data.items.map((item, index) => (
        <article className="panel matched-product" key={item.id}>
          <ProductIcon category={item.categoryId} />
          <div className="grow">
            <p className="fine">
              {item.quantity} {item.unit.toLowerCase()} · “{item.rawText}”
            </p>
            {item.product ? (
              <>
                <h3>{item.product.name}</h3>
                <p className="fine">
                  {item.product.packageKnown === false
                    ? "Package unknown"
                    : `${item.product.packageAmount} ${item.product.packageUnit} per pack`}
                </p>
                {[
                  "PURCHASE_HISTORY",
                  "LOCAL_AI_PERSONALIZED",
                  "CLOUD_AI_PERSONALIZED",
                ].includes(item.matchType || "") && (
                  <span className="badge full_match">
                    Based on your confirmed choices
                  </span>
                )}
                <ProductOffer product={item.product} />
                <p className="fine">{item.explanation}</p>
              </>
            ) : (
              <>
                <h3>No verified priced product found</h3>
                <p>
                  {item.explanation || "Try a more specific product or brand."}
                </p>
                <Link className="text-link" to={`/shopping/${id}/review`}>
                  Edit this item
                </Link>
              </>
            )}
            {item.alternatives?.filter((p) => p.id !== item.productId).length >
              0 && (
              <details>
                <summary>Other priced choices</summary>
                {item.alternatives
                  .filter((p) => p.id !== item.productId)
                  .map((p) => (
                    <div key={p.id} className="priced-alternative">
                      <strong>{p.name}</strong>
                      <ProductOffer product={p} />
                      <button
                        className="button secondary small"
                        disabled={change.isPending}
                        onClick={() => change.mutate({ index, product: p })}
                      >
                        Choose this product
                      </button>
                    </div>
                  ))}
              </details>
            )}
          </div>
        </article>
      ))}
      {change.error && <ErrorState error={change.error} />}
      <div className="actions">
        <Link className="button" to={`/shopping/${id}/preferences`}>
          Find nearby prices
        </Link>
        <Link className="text-link" to={`/shopping/${id}/review`}>
          Change items
        </Link>
      </div>
      <p className="fine">
        Online and chain prices are labeled. Nearby baskets use verified quotes
        for the selected shop; incomplete baskets stay clearly marked.
      </p>
    </div>
  );
}
