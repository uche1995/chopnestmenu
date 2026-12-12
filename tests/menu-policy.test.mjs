import test from "node:test";
import assert from "node:assert/strict";
import { menuPublicationIssue } from "../src/lib/menu-policy.ts";

test("allows a pending unpublished draft", () => {
  assert.equal(menuPublicationIssue({ priceNaira: null, isListed: false, isAvailable: false, requiresAdminReview: false }), null);
});

test("requires a confirmed price before listing", () => {
  assert.match(menuPublicationIssue({ priceNaira: null, isListed: true, isAvailable: false, requiresAdminReview: false }) ?? "", /price/i);
});

test("requires listing and a price before availability", () => {
  assert.match(menuPublicationIssue({ priceNaira: 1500, isListed: false, isAvailable: true, requiresAdminReview: false }) ?? "", /listed/i);
});

test("keeps review-marked catalogue entries unpublished", () => {
  assert.match(menuPublicationIssue({ priceNaira: 7000, isListed: true, isAvailable: false, requiresAdminReview: true }) ?? "", /review/i);
});

test("allows a priced, listed item after review", () => {
  assert.equal(menuPublicationIssue({ priceNaira: 7000, isListed: true, isAvailable: true, requiresAdminReview: false }), null);
});
