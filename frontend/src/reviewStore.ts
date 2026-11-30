export interface SlotReview {
  visitId: string;
  row: number;
  slot: number;
  action: "confirm" | "correct";
  /** null means the reviewer marked the slot unknown. */
  productId: string | null;
}

const STORAGE_KEY = "planogram-review-v1";

export function reviewKey(visitId: string, row: number, slot: number): string {
  return `${visitId}:${row}:${slot}`;
}

/** A confirm with no product id does not settle the slot. */
export function reviewSettled(review: SlotReview | undefined): boolean {
  if (!review) return false;
  if (review.action === "confirm") return review.productId != null;
  return true;
}

export function loadReviews(): Map<string, SlotReview> {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return new Map();
  try {
    const parsed = JSON.parse(raw) as SlotReview[];
    return new Map(parsed.map((review) => [reviewKey(review.visitId, review.row, review.slot), review]));
  } catch {
    return new Map();
  }
}

export function saveReviews(reviews: Map<string, SlotReview>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...reviews.values()]));
}
