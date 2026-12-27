/** Run with: npm test. RE dates, EP manager matching and reminders. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { EpView } from "./types";
import { addDays, canEdit, isDay, matchEpm, parseTimeline, reEvents, stageOfEp, viewReminder, type CalEp, type Reminder } from "./calendar";

test("RE dates are read the way people type them", () => {
  const ok = (t: string, start: string, end: string) => assert.deepEqual(parseTimeline(t), { start, end }, t);
  ok("1 August 2026 - 7th September 2026", "2026-08-01", "2026-09-07");
  ok("13 Jul 2026 - 2 sep 2026", "2026-07-13", "2026-09-02");
  ok("1 - 28 Agustus 2026", "2026-08-01", "2026-08-28");
  ok("20 December - 5 January 2027", "2026-12-20", "2027-01-05");
  ok("01/08/2026 - 07/09/2026", "2026-08-01", "2026-09-07");
  for (const bad of ["", "TBA", "August 2026", "1 August 2026", "31 Feb 2026 - 3 Mar 2026", "9 Sep 2026 - 1 Aug 2026", "August 1, 2026 - September 7, 2026"]) assert.equal(parseTimeline(bad), null, bad);
  assert.equal(isDay("2026-02-30"), false);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
test("a login is matched to one EP manager, or to nobody", () => {
  const names = ["Bimo SAntika", "Laras Anindya Putri", "Reza Fauzan", "Unassigned"];
  assert.equal(matchEpm(names, { name: "Bimo Santika" }), "Bimo SAntika");
  assert.equal(matchEpm(names, { name: "Laras Putri" }), "Laras Anindya Putri");
  assert.equal(matchEpm(names, { name: "bimo" }), "Bimo SAntika");
  assert.equal(matchEpm(names, { name: "Putri" }), undefined);
  assert.equal(matchEpm(names, { name: "Someone Else" }), undefined);
  assert.equal(matchEpm(["Bimo Santika", "Bimo Putra"], { name: "Bimo" }), undefined);
  assert.equal(matchEpm(names, { name: "Bimo Santika", epm: "Reza Fauzan" }), "Reza Fauzan");
});
const ep = (o: Partial<CalEp> = {}): CalEp => ({ product: "gv", productLabel: "GV", key: "a", name: "A", responsible: "Bimo", onBreak: false, start: "2027-01-10", end: "2027-02-10", docs: [{ key: "x", label: "X", done: true }, { key: "y", label: "Y", done: false }], ...o });
const rem = (o: Partial<Reminder> = {}): Reminder => ({ id: "1", product: "gv", ep: "a", epName: "A", epm: "Old", docs: [{ key: "x", label: "X" }, { key: "y", label: "Y" }], due: "2027-01-03", by: "me@x.id", byName: "Me", createdAt: "2027-01-01", ...o });
test("reminders finish by themselves once everything is uploaded", () => {
  const v = viewReminder(rem(), [ep()], "2027-01-01");
  assert.deepEqual([v.done, v.days, v.owner, v.left.map((d) => d.key)], [false, 2, "Bimo", ["y"]]);
  assert.equal(viewReminder(rem({ docs: [{ key: "x", label: "X" }] }), [ep()], "2027-01-01").done, true);
  assert.equal(viewReminder(rem({ docs: [], note: "call" }), [ep()], "2027-01-01").done, false);
  assert.equal(viewReminder(rem({ closed: "2027-01-02" }), [ep()], "2027-01-01").done, true);
  assert.equal(viewReminder(rem(), [ep({ product: "gta" })], "2027-01-01").found, false);
});
test("only the maker, the EP manager and admins can change a reminder", () => {
  const v = viewReminder(rem(), [ep()], "2027-01-01");
  assert.equal(canEdit(v, { email: "me@x.id", isAdmin: false }), true);
  assert.equal(canEdit(v, { email: "b@x.id", epm: "Bimo", isAdmin: false }), true);
  assert.equal(canEdit(v, { email: "b@x.id", epm: "Laras", isAdmin: false }), false);
  assert.equal(canEdit(v, { email: "b@x.id", isAdmin: true }), true);
});
test("break accounts don't get RE dates they never reached", () => {
  const kinds = (tag?: string) => reEvents([ep({ breakTag: tag })]).map((e) => e.kind);
  assert.deepEqual([kinds(), kinds("BREAK RE"), kinds("BREAK APD")], [["start", "end"], ["start"], []]);
});
test("active, finished and complete", () => {
  const e = (o: object) => stageOfEp({ onBreak: false, done: 5, total: 10, ...o } as EpView, "2027-01-10");
  assert.equal(e({ end: "2027-01-09" }), "finished");
  assert.equal(e({ end: "2027-01-10" }), "active"); // the last day still counts as on exchange
  assert.equal(e({ end: "2027-02-01", exchangeStatus: "Completed" }), "active"); // the date wins
  assert.equal(e({ exchangeStatus: "Completed" }), "finished");
  assert.equal(e({}), "active");
  assert.equal(e({ end: "2026-01-01", done: 10 }), "complete");
  assert.equal(e({ end: "2026-01-01", onBreak: true }), "break");
});
