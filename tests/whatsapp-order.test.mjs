import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsAppOrderMessage, buildWhatsAppTrayMessage, buildWhatsAppUrl } from '../src/lib/whatsapp-order.ts';

test('builds the direct WhatsApp conversation from every tray line and its instructions', () => {
  const message = buildWhatsAppTrayMessage([
    { name: 'Crispy Chicken', sectionName: 'Regulars', unitPriceMinorUnits: 300000, quantity: 1 },
    { name: 'White Rice & Stew', sectionName: 'Regulars', unitPriceMinorUnits: 300000, quantity: 1, specialInstructions: 'No onions' },
  ], 600000);
  assert.match(message, /Crispy Chicken × 1 — ₦3,000/);
  assert.match(message, /White Rice & Stew × 1 — ₦3,000/);
  assert.match(message, /Instructions: No onions/);
  assert.match(message, /Tray subtotal: ₦6,000/);
  assert.match(message, /help me with the order details/);
});

test('formats a complete structured order using NGN and preserves the expected total', () => {
  const message = buildWhatsAppOrderMessage({
    restaurantName: 'Chopnest', orderReference: 'CN-000001', customerName: 'Ada Okafor', phoneNumber: '08012345678', orderType: 'takeaway',
    preferredPickupTime: '1:30 pm', generalInstructions: 'Please call on arrival',
    items: [
      { name: 'Jollof Rice', sectionName: 'Rice Specialties', unitPriceMinorUnits: 700000, quantity: 2, specialInstructions: 'Extra pepper' },
      { name: 'Grilled Chicken', sectionName: 'Proteins & Grills', unitPriceMinorUnits: 400000, quantity: 1 },
    ],
    packaging: [{ name: 'Takeaway pack', quantity: 1, priceMinorUnits: 40000 }], foodSubtotalMinorUnits: 1800000,
    addonsSubtotalMinorUnits: 0, packagingSubtotalMinorUnits: 40000, deliveryFeeMinorUnits: 0, totalMinorUnits: 1840000,
  });
  assert.match(message, /\*GRAND TOTAL: ₦18,400\*/);
  assert.match(message, /Extra pepper/);
  assert.match(message, /Takeaway pack × 1/);
  assert.match(message, /Please call on arrival/);
});

test('encodes a WhatsApp URL and rejects malformed destination numbers', () => {
  const url = buildWhatsAppUrl('2347025352494', 'Hello Chopnest\nOrder: ₦1,000');
  assert.match(url, /^https:\/\/wa\.me\/2347025352494\?text=/);
  assert.match(decodeURIComponent(url), /Hello Chopnest\nOrder: ₦1,000/);
  assert.throws(() => buildWhatsAppUrl('+2347025352494', 'Hello'));
});

test('marks unknown delivery charge as a confirmed-later amount without a fake grand total', () => {
  const message = buildWhatsAppOrderMessage({ restaurantName: 'Chopnest', orderReference: 'CN-000002', customerName: 'Ada', orderType: 'delivery', deliveryAddress: 'Abakaliki', items: [{ name: 'Meal', sectionName: 'Meals', unitPriceMinorUnits: 1740000, quantity: 1 }], packaging: [], foodSubtotalMinorUnits: 1740000, addonsSubtotalMinorUnits: 0, packagingSubtotalMinorUnits: 0, deliveryFeeMinorUnits: null, totalMinorUnits: null });
  assert.match(message, /Delivery Fee: To be confirmed by the restaurant/);
  assert.match(message, /KNOWN SUBTOTAL: ₦17,400/);
  assert.doesNotMatch(message, /GRAND TOTAL/);
});
