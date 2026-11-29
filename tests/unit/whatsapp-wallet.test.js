const test = require('node:test');
const assert = require('node:assert');
require('../setup');
const { normalizeWallet, computeWallet, sumPricingCost, spendSince, DEFAULT_LOW_AT } = require('../../lib/whatsapp-wallet');

const r = (amount, at = '2026-11-28T10:00:00Z') => ({ id: Math.random().toString(36).slice(2), amount, at });

test('balance = recharged minus what Meta says was spent', () => {
  const w = normalizeWallet({ recharges: [r(100), r(50, '2026-11-29T10:00:00Z')], lowAt: 20 });
  assert.deepStrictEqual(computeWallet(w, 30), { recharged: 150, spend: 30, balance: 120, low: false, empty: false });
});

test('low and empty are flagged, only after a recharge exists', () => {
  const w = normalizeWallet({ recharges: [r(100)], lowAt: 20 });
  assert.strictEqual(computeWallet(w, 85).low, true);
  assert.strictEqual(computeWallet(w, 100).empty, true);
  assert.strictEqual(computeWallet(w, 120).empty, true);
  const none = normalizeWallet(null);
  assert.strictEqual(computeWallet(none, 0).low, false);
  assert.strictEqual(computeWallet(none, 0).empty, false);
  assert.strictEqual(none.lowAt, DEFAULT_LOW_AT);
});

test('when Meta spend cannot be read the balance is not reduced and the spend shows as unknown', () => {
  const w = normalizeWallet({ recharges: [r(100)] });
  const v = computeWallet(w, null);
  assert.strictEqual(v.spend, null);
  assert.strictEqual(v.balance, 100);
});

test('spend counts from the first recharge', () => {
  const w = normalizeWallet({ recharges: [r(50, '2026-12-01T00:00:00Z'), r(100, '2026-11-28T00:00:00Z')] });
  assert.strictEqual(spendSince(w).toISOString(), '2026-11-28T00:00:00.000Z');
  assert.strictEqual(spendSince(normalizeWallet(null)), null);
});

test('bad saved data is ignored', () => {
  const w = normalizeWallet({ recharges: [{ id: '', amount: 5, at: '2026-11-28' }, { id: 'a', amount: -3, at: '2026-11-28' }, { id: 'b', amount: 'x', at: '2026-11-28' }, { id: 'c', amount: 10, at: 'nope' }, { id: 'd', amount: 10, at: '2026-11-28T00:00:00Z' }], lowAt: -5 });
  assert.strictEqual(w.recharges.length, 1);
  assert.strictEqual(w.lowAt, DEFAULT_LOW_AT);
});

test('Meta pricing analytics cost is added up from any nesting', () => {
  const json = { pricing_analytics: { data: [{ data_points: [{ cost: 0.5, volume: 2 }, { cost: 1.25 }] }, { data_points: [{ cost: 0.25 }] }] } };
  assert.strictEqual(sumPricingCost(json), 2);
  assert.strictEqual(sumPricingCost({ id: '1' }), 0);
  assert.strictEqual(sumPricingCost(null), 0);
});
