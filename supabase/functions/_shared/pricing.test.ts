// Run: node --test supabase/functions/_shared/pricing.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { bestDiscount, dayContext, networkOf, personalPrice, ruleApplies, tripCost, type DayCtx, type Rule } from "./pricing.ts";

const R = (r: Partial<Rule> & Pick<Rule, "id" | "card" | "network" | "ct">): Rule => ({ verified: true, label: "", ...r });
const RULES: Rule[] = [
  R({ id: "viada-base", card: "viadaplus", network: "viada", ct: 3 }),
  R({ id: "viada-local", card: "viadaplus", network: "viada", ct: 10, stationFlag: "promo_local" }),
  R({ id: "viada-weekend", card: "viadaplus", network: "viada", ct: 10, days: [6, 0], holidays: true, verified: false }),
  R({ id: "viada-study", card: "viadastudy", network: "viada", ct: 10 }),
  R({ id: "ck-base", card: "ckextra", network: "ck", ct: 3.5 }),
  R({ id: "ck-weekend", card: "ckextra", network: "ck", ct: 10, days: [5, 6, 0], validUntil: "2026-11-04" }),
  R({ id: "ck-aciu", card: "aciu", network: "ck", ct: 3.5, fuelCt: { snd: 4.3 } }),
  R({ id: "neste-wed", card: "neste", network: "neste", ct: 7, days: [3] }),
  R({ id: "bp-card", card: "bp", network: "bp", ct: 3, excludeFlag: "cash_price_plus" }),
];
const day = (dow: number, date = "2026-10-07", holiday = false): DayCtx => ({ dow, date, holiday });
const viada = { company: "UAB Viada LT" }, viadaLocal = { company: "UAB Viada LT", promo_local: true };
const ck = { company: "UAB Circle K Lietuva" }, neste = { company: "UAB Neste Lietuva" };
const bp = { company: "UAB Baltic Petroleum" }, bpCashPlus = { company: "UAB Baltic Petroleum", cash_price_plus: true };

test("network detection", () => {
  assert.equal(networkOf("UAB Circle K Lietuva"), "ck");
  assert.equal(networkOf("UAB Jozita"), null);
});

test("no cards, no discount", () => {
  assert.equal(bestDiscount(viada, "benzinas_95", [], RULES, day(3)), null);
});

test("Circle K: 3.5 ct on weekdays, 10 ct Friday to Sunday, back to 3.5 after the campaign ends", () => {
  assert.equal(bestDiscount(ck, "benzinas_95", ["ckextra"], RULES, day(3))?.ct, 3.5);
  assert.equal(bestDiscount(ck, "benzinas_95", ["ckextra"], RULES, day(6))?.ct, 10);
  assert.equal(bestDiscount(ck, "benzinas_95", ["ckextra"], RULES, day(5, "2026-11-10"))?.ct, 3.5);
});

test("per fuel override: Maxima AČIŪ gives 4.3 ct on LPG", () => {
  assert.equal(bestDiscount(ck, "snd", ["aciu"], RULES, day(3))?.ct, 4.3);
  assert.equal(bestDiscount(ck, "dyzelinas", ["aciu"], RULES, day(3))?.ct, 3.5);
});

test("station flags: VIADA local promo and BP CASH PRICE+ exclusion", () => {
  assert.equal(bestDiscount(viadaLocal, "benzinas_95", ["viadaplus"], RULES, day(3))?.ct, 10);
  assert.equal(bestDiscount(viada, "benzinas_95", ["viadaplus"], RULES, day(3))?.ct, 3);
  assert.equal(bestDiscount(bpCashPlus, "benzinas_95", ["bp"], RULES, day(1)), null);
  assert.equal(bestDiscount(bp, "benzinas_95", ["bp"], RULES, day(1))?.ct, 3);
});

test("holidays count as weekend for rules that say so", () => {
  assert.equal(bestDiscount(viada, "benzinas_95", ["viadaplus"], RULES, day(1, "2026-11-02", true))?.ct, 10);
  assert.equal(bestDiscount(viada, "benzinas_95", ["viadaplus"], RULES, day(1, "2026-11-03", false))?.ct, 3);
});

test("unverified rules can be switched off", () => {
  const weekend = RULES.find((r) => r.id === "viada-weekend")!;
  assert.equal(ruleApplies(weekend, viada, day(6), true), true);
  assert.equal(ruleApplies(weekend, viada, day(6), false), false);
});

test("discounts never stack: the biggest one wins", () => {
  const d = bestDiscount(viadaLocal, "benzinas_95", ["viadaplus", "viadastudy"], RULES, day(3));
  assert.equal(d?.ct, 10);
  assert.equal(bestDiscount(neste, "benzinas_95", ["neste"], RULES, day(3))?.ct, 7);
  assert.equal(bestDiscount(neste, "benzinas_95", ["neste"], RULES, day(4)), null);
});

test("personal price is cash minus discount, rounded to 0.001", () => {
  const p = personalPrice(1.879, neste, "benzinas_95", ["neste"], RULES, day(3));
  assert.equal(p.you, 1.809);
  assert.equal(p.discount?.rule.id, "neste-wed");
});

test("trip cost includes the drive there and back", () => {
  assert.equal(Math.round(tripCost(2, 0, 40) * 100) / 100, 80);
  assert.equal(Math.round(tripCost(2, 10, 40, 7) * 100) / 100, 82.8);
});

test("day context uses Lithuanian time, not UTC", () => {
  // 2026-10-07 22:30 UTC is already Thursday 01:30 in Vilnius
  const d = dayContext(new Date("2026-10-07T22:30:00Z"), ["2026-10-08"]);
  assert.equal(d.date, "2026-10-08");
  assert.equal(d.dow, 4);
  assert.equal(d.holiday, true);
});
