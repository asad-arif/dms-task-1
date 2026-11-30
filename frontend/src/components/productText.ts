import type { Catalog, SlotObservation } from "../../../shared/types.ts";
import type { SlotReview } from "../reviewStore.ts";

export function productText(
  slot: SlotObservation,
  review: SlotReview | undefined,
  catalog: Catalog,
): { title: string; detail: string; client: boolean } {
  if (review?.productId && (review.action === "correct" || review.action === "confirm")) {
    const product = catalog.products.get(review.productId);
    const note = review.action === "correct" ? "corrected" : "confirmed";
    return {
      title: product ? `${product.brand} ${product.variant}` : review.productId,
      detail: product ? `${product.packSize} · ${note}` : note,
      client: product?.manufacturer === "CLIENT",
    };
  }

  if (review?.action === "correct") {
    return { title: "Unknown", detail: "Marked by reviewer", client: false };
  }

  if (!slot.productId) {
    if (slot.status === "unlisted") {
      return { title: slot.rawLabel ?? "Unlisted", detail: "Not in the product master", client: false };
    }
    return { title: "Unreadable", detail: "No product id", client: false };
  }

  const product = catalog.products.get(slot.productId);
  const confidence = `${Math.round(slot.confidence * 100)}%`;
  return {
    title: product ? `${product.brand} ${product.variant}` : slot.productId,
    detail: review ? `${confidence} · confirmed` : product ? `${product.packSize} · ${confidence}` : confidence,
    client: product?.manufacturer === "CLIENT",
  };
}
