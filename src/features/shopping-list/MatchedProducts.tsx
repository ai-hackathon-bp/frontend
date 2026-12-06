import { useRef } from "react";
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
import { ProductActions } from "./ProductActions";
type Choice = { itemId: number; product: Product; refresh?: boolean };
export default function MatchedProducts() {
  const pendingSave = useRef<Choice | undefined>(undefined);
  const { id } = useParams(),
    qc = useQueryClient();
  const q = useQuery({
    queryKey: ["list", id],
    queryFn: () => api<ShoppingList>(`/shopping-lists/${id}`),
  });
  const change = useMutation({
    mutationFn: async (choice: Choice | undefined) => {
      if (choice) {
        pendingSave.current = choice;
        const list = choice.refresh
          ? await api<ShoppingList>(`/shopping-lists/${id}`)
          : q.data!;
        if (!list.items.some(item => item.id === choice.itemId))
          throw new Error("This item changed. Reload your list and choose a product again.");
        const saved = await api<ShoppingList>(
          `/shopping-lists/${id}`,
          "PATCH",
          editBody(list, list.items.map(item =>
            item.id === choice.itemId ? { ...item, productId: choice.product.id } : item,
          )),
        );
        // Saving advances the version even if the following model request fails.
        qc.setQueryData(["list", id], saved);
        pendingSave.current = undefined;
      }
      return api<ShoppingList>(
        `/shopping-lists/${id}/resolve-products`,
        "POST",
      );
    },
    onSuccess: (d) => qc.setQueryData(["list", id], d),
  });
  const policy = useMutation({mutationFn: ({itemId,allowed}:{itemId:number;allowed:boolean})=>api<ShoppingList>(`/shopping-lists/${id}/items/${itemId}/substitution`,"PUT",{allowed}),onSuccess:d=>qc.setQueryData(["list",id],d)});
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading layout="products" label="Finding your products…" />;
  return (
    <div className="narrow">
      <Link className="back-link" to={`/shopping/${id}/review`}>
        ← Edit your list
      </Link>
      <p className="journey-step">02 / YOUR PRODUCTS</p>
      <PageTitle
        eyebrow="A MATCH FOR YOUR SHOP"
        title="Suggested for your list"
      />
      {q.data.items.map((item) => (
        <article className="panel matched-product" key={item.id}>
          <ProductIcon category={item.categoryId} />
          <div className="grow">
            <div className="matched-product-header">
              <p className="fine">{item.quantity} {item.unit.toLowerCase()} · “{item.rawText}”</p>
              <ProductActions item={item} listId={id!} busy={change.isPending || policy.isPending}
                onChoose={product => change.mutate({itemId: item.id!, product})}
                onPolicy={allowed => policy.mutate({itemId: item.id!, allowed})} policyError={policy.error}/>
            </div>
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
                <ProductOffer product={item.product} showDetails={false} />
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

          </div>
        </article>
      ))}
      {change.error && <ErrorState error={change.error} retry={() => change.mutate(pendingSave.current ? { ...pendingSave.current, refresh: true } : undefined)} />}
      {policy.error && <ErrorState error={policy.error} />}
      <div className="actions">
        <Link className="button" to={`/shopping/${id}/preferences`}>
          Find nearby prices
        </Link>
        <Link className="text-link" to={`/shopping/${id}/review`}>
          Change items
        </Link>
      </div>
      <p className="fine">
        We compare nearby shops next. A ~ price is a planning estimate; the final price and availability may differ.
      </p>
    </div>
  );
}
