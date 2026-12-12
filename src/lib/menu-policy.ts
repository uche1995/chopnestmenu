export type MenuPublicationState = {
  priceNaira: number | null;
  isListed: boolean;
  isAvailable: boolean;
  requiresAdminReview: boolean;
};

export function menuPublicationIssue(state: MenuPublicationState): string | null {
  if (state.requiresAdminReview && (state.isListed || state.isAvailable)) return "Review marked items must remain unpublished and unavailable until approved.";
  if (state.isListed && state.priceNaira === null) return "Confirm a price before listing this item.";
  if (state.isAvailable && (!state.isListed || state.priceNaira === null)) return "Available items must be listed and have a price.";
  return null;
}
