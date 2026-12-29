/** Run with: npm test. Covers the rules that are easy to break: break EPs, double accounts and blank template columns. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { breakKind, isPlaceholderName, pairAccounts, splitTag } from "./accounts";
import { buildQuarterlyEp, buildMonthlyEp, dateSerial, parseMonthly, parseQuarterly, planMDates, planQDefer, windowFor } from "./audit";
import { computeEps, parseTracker, type Cell, type Grid } from "./tracker";
import { sanitize, type AppConfig } from "./appconfig";
import { DEFAULT_RULES } from "./catalog";
import fixture from "./demo-fixture.json";
import auditFixture from "./demo-audit.json";

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const d = (s: string) => new Date(s + "T00:00:00Z");

test("names, tags and blank columns", () => {
  assert.deepEqual(splitTag("[BREAK APD] Nadira Kinanti"), { name: "Nadira Kinanti", tag: "BREAK APD" });
  assert.equal(breakKind("BREAK APD"), "apd"); assert.equal(breakKind("Break RE"), "re"); assert.equal(breakKind("BREAK"), "unknown"); assert.equal(breakKind("ACTIVE"), undefined);
  for (const n of ["EP Name", "ep name 3", "[BREAK] EP Name", "#N/A", "-"]) assert.ok(isPlaceholderName(n), n);
  for (const n of ["Eko", "Dizza Azzahra Tanuwidjaja", "Name Lee"]) assert.ok(!isPlaceholderName(n), n);
});

test("two accounts of one person never share a row", () => {
  const brk = { name: "[BREAK APD] Nadira Kinanti Wardhana", approved: d("2026-04-12") }, act = { name: "Nadira Kinanti Wardhana", approved: d("2026-08-02") };
  const april = { name: "Nadira Kinanti Wardhana", approved: d("2026-04-12") }, august = { name: "Nadira Kinanti Wardhana", approved: d("2026-08-02") };
  // the monthly sheet has no break tag: the approval date decides
  const one = pairAccounts([act, brk], [april]);
  assert.equal(one.get(brk), april); assert.equal(one.get(act), undefined);
  const two = pairAccounts([brk, act], [august, april]);
  assert.equal(two.get(brk), april); assert.equal(two.get(act), august);
  // the tracker has no dates: the active account gets the untagged column
  const t = { name: "Nadira Kinanti Wardhana" };
  assert.equal(pairAccounts<{ name: string }, { name: string }>([brk, act], [t]).get(act), t);
});

test("tracker: blank columns are skipped and twins stay apart", () => {
  const f = copy(fixture) as unknown as { real: Grid; prep: Grid };
  const before = parseTracker(f.real, f.prep);
  f.real[4][8] = { v: "EP Name" };
  f.real[4][10] = { v: "[BREAK APD] Anya Prasetyo" };
  const p = parseTracker(f.real, f.prep);
  assert.equal(p.eps.length, before.eps.length - 1);
  const twins = p.eps.filter((e) => e.name === "Anya Prasetyo");
  assert.equal(twins.length, 2); assert.ok(twins.every((e) => e.twin)); assert.notEqual(twins[0].key, twins[1].key); assert.notEqual(twins[0].short, twins[1].short);
  assert.equal(twins.filter((e) => e.prepCol !== undefined).length, 1);
  assert.equal(computeEps(p, f.real, f.prep).find((e) => e.key === twins[1].key)?.onBreak, true);
  assert.equal(before.items.filter((i) => i.multi).length > 5, true);
});

test("audit: how far each kind of break is documented", () => {
  const g = copy(auditFixture.q.gv) as unknown as { grid: Grid; merges: { r1: number; r2: number; c1: number; c2: number }[] };
  const col = g.grid[7].findIndex((c: Cell) => c?.v === "Anya Prasetyo");
  const set = (r: number, v: string) => { g.grid[r][col] = { v }; };
  set(14, "02/07/2026"); set(15, "10/08/2026"); set(16, "20/09/2026");
  const w = windowFor(2026, 3);
  const phases = (name: string) => {
    set(7, name);
    const p = parseQuarterly(g.grid, g.merges), ep = p.eps.find((e) => e.col === col)!;
    const v = buildQuarterlyEp(p, g.grid, ep, w);
    assert.equal(v.total, v.blocks.filter((b) => b.phase === "due").reduce((n, b) => n + b.total, 0));
    assert.ok(planQDefer(p, g.grid, ep, w).length === 0);
    return Object.fromEntries(v.blocks.map((b) => [b.dateType, b.phase]));
  };
  assert.deepEqual(phases("Anya Prasetyo"), { approved: "due", realized: "due", finished: "due" });
  assert.deepEqual(phases("[BREAK APD] Anya Prasetyo"), { approved: "due", realized: "notneeded", finished: "notneeded" });
  assert.deepEqual(phases("[BREAK RE] Anya Prasetyo"), { approved: "due", realized: "due", finished: "notneeded" });
});

test("audit: documents the auditor marked N/A are not counted", () => {
  const g = copy(auditFixture.q.gv) as unknown as { grid: Grid; merges: { r1: number; r2: number; c1: number; c2: number }[] };
  const p = parseQuarterly(g.grid, g.merges), ep = p.eps[0], w = windowFor(2026, 2);
  const block = p.blocks.find((b) => b.dateType === "approved" && b.slots.length)!, slot = block.slots[0];
  for (const r of slot.rows) { g.grid[r][ep.col] = null; g.grid[r][ep.col + 1] = null; }
  const total = () => buildQuarterlyEp(p, g.grid, ep, w).blocks.find((b) => b.code === block.code)!.total;
  const full = total();
  g.grid[slot.rows[0]][ep.col + 1] = { v: "N/A" };
  assert.equal(total(), full - 1);
});

test("monthly rows carry the approval date", () => {
  const m = parseMonthly(auditFixture.m.grid as unknown as Grid);
  assert.equal(m.rows[0].approved?.toISOString().slice(0, 10), "2026-05-23");
});

test("dates typed in the hub land in the right cell and never overwrite someone else's change", () => {
  const grid = copy(auditFixture.m.grid) as unknown as Grid, p = parseMonthly(grid), row = p.rows.find((r) => r.row === 8)!;
  const label = "EP Payment Date", at = () => buildMonthlyEp(p, grid, row).dates.find((x) => x.label === label)!;
  const plan = (value: string, was: string) => planMDates(p, grid, row, [{ label, value, was }]);
  assert.deepEqual([dateSerial("2026-06-01"), dateSerial("2026-02-31"), dateSerial("0002-01-01")], [46174, null, null]);
  assert.equal(at().filled, false);
  assert.deepEqual(plan("2026-06-10", ""), { ops: [{ tab: "real", row: 8, col: 21, kind: "date", serial: 46183 }] });
  assert.ok("error" in plan("2026-02-31", ""));
  grid[8][21] = { v: "10 Jun" }; // text the hub can't read is shown, and may be replaced
  assert.equal(at().text, "10 Jun"); assert.ok("ops" in plan("2026-06-10", "10 Jun"));
  grid[8][21] = { v: "11/06/2026", n: 46184 };
  assert.equal(at().value, "2026-06-11"); assert.ok("error" in plan("2026-06-10", "")); assert.ok("ops" in plan("", "2026-06-11"));
  grid[8][21] = { v: "11/06/2026", n: 46184, f: true };
  assert.ok("error" in plan("2026-06-10", "2026-06-11"));
});

test("saving Setup can't change the team list", () => {
  const prev: AppConfig = { products: [], audits: [], rules: DEFAULT_RULES, handover: ["a"], members: [{ email: "o@x.id", name: "O", role: "owner" }] };
  const out = sanitize({ ...prev, handover: [], members: [{ email: "evil@x.id", name: "E", role: "owner" }] }, prev);
  assert.deepEqual(out.members, prev.members); assert.deepEqual(out.handover, ["a"]);
});
