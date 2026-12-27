/** Calendar rules: RE dates, reminders and "which EP manager am I". No server code here, so pages can use it too. */
import { breakKind } from "./accounts";
import type { EpView, ItemDef } from "./types";

export interface Doc { key: string; label: string }
export interface Reminder {
  id: string; product: string; ep: string; epName: string; epm: string;
  docs: Doc[]; due: string; note?: string; // due = YYYY-MM-DD
  by: string; byName: string; createdAt: string;
  asked?: string; // the day the EP manager said "Yes, I asked"
  closed?: string; // closed by hand. Reminders with documents also finish by themselves
}
export interface CalEp {
  product: string; productLabel: string; key: string; name: string; breakTag?: string; responsible: string;
  start?: string; end?: string; timeline?: string; onBreak: boolean; docs: (Doc & { done: boolean })[];
}
export interface ReminderView extends Reminder {
  items: (Doc & { done: boolean })[]; left: Doc[]; done: boolean; days: number; owner: string; found: boolean;
}

/* ---------- dates ---------- */
/** Today in Indonesia. The server runs on UTC, which would be a day behind every morning. */
export const todayWib = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const isDay = (d: unknown): d is string => typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(utc(d)) && new Date(utc(d)).toISOString().startsWith(d);
export const addDays = (d: string, n: number) => new Date(utc(d) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);
export const nice = (d: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(utc(d));
export const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`);

const MONTH: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, ags: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
/** "1 August 2026 - 7th September 2026" (the Timeline row) -> start and end. Also "1 - 28 Aug 2026" and "01/08/2026 - 07/09/2026". */
export function parseTimeline(text: string): { start: string; end: string } | null {
  const found: { d: number; m?: number; y?: number }[] = [];
  const re = /(?<!\d)(\d{1,2})[/.](\d{1,2})[/.](20\d\d)|(?<!\d)(\d{1,2})(?!\d)(?:st|nd|rd|th)?(?:\s*([a-z]{3,9})\.?)?(?:,?\s*(20\d\d))?/gi;
  for (const x of text.matchAll(re)) {
    if (x[1]) { found.push({ d: +x[1], m: +x[2], y: +x[3] }); continue; }
    found.push({ d: +x[4], m: x[5] ? MONTH[x[5].slice(0, 3).toLowerCase()] : undefined, y: x[6] ? +x[6] : undefined });
  }
  if (found.length !== 2) return null;
  const [a, b] = found;
  if (!b.m || !b.y) return null;
  const am = a.m ?? b.m, ay = a.y ?? (am > b.m ? b.y - 1 : b.y);
  const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const start = iso(ay, am, a.d), end = iso(b.y, b.m, b.d);
  return isDay(start) && isDay(end) && start <= end ? { start, end } : null;
}

/* ---------- where an EP stands ---------- */
export type Stage = "break" | "complete" | "finished" | "active";
/** complete = every document is in. finished = the exchange is over but documents are missing (still counts as active). */
export function stageOfEp(e: EpView, today: string): Stage {
  if (e.onBreak) return "break";
  if (e.total > 0 && e.done === e.total) return "complete";
  return (e.end ? e.end < today : /^\s*(finish|complet)/i.test(e.exchangeStatus ?? "")) ? "finished" : "active";
}

/* ---------- EP managers ---------- */
const words = (s: string) => s.toLowerCase().replace(/[^\p{L} ]/gu, " ").split(/\s+/).filter(Boolean);
/** The EP manager name in the sheet that belongs to the signed-in person: what they picked, otherwise a clear name match. */
export function matchEpm(names: string[], me: { name: string; epm?: string }): string | undefined {
  const same = (a: string, b: string) => words(a).join(" ") === words(b).join(" ");
  if (me.epm) { const hit = names.find((n) => same(n, me.epm!)); if (hit) return hit; }
  const w = words(me.name);
  if (!w.length) return undefined;
  const hits = names.filter((n) => {
    const o = words(n), [short, long] = o.length < w.length ? [o, w] : [w, o];
    return n !== "Unassigned" && short.length > 0 && short.every((x) => long.includes(x)) && (short.length > 1 || short[0] === long[0]);
  });
  return hits.length === 1 ? hits[0] : undefined; // two people could match: don't guess
}
export const epmNames = (eps: { responsible: string }[]) => [...new Set(eps.map((e) => e.responsible))].sort((a, b) => a.localeCompare(b));

/* ---------- reminders ---------- */
export function toCalEps(eps: EpView[], items: ItemDef[], product: { key: string; label: string }): CalEp[] {
  return eps.map((e) => ({
    product: product.key, productLabel: product.label, key: e.key, name: e.name, breakTag: e.breakTag, responsible: e.responsible,
    start: e.start, end: e.end, timeline: e.timeline, onBreak: e.onBreak,
    docs: items.filter((i) => e.states[i.key]).map((i) => ({ key: i.key, label: i.label.trim(), done: ["done", "nodiff"].includes(e.states[i.key].status) })),
  }));
}

export function viewReminder(r: Reminder, eps: CalEp[], today: string): ReminderView {
  const ep = eps.find((e) => e.product === r.product && e.key === r.ep);
  const items = r.docs.map((d) => ({ ...d, done: ep?.docs.find((x) => x.key === d.key)?.done ?? false }));
  const left = items.filter((i) => !i.done);
  return { ...r, items, left, done: !!r.closed || (items.length > 0 && !left.length), days: daysBetween(today, r.due), owner: ep?.responsible ?? r.epm, found: !!ep };
}
export const byDue = (a: ReminderView, b: ReminderView) => a.due.localeCompare(b.due) || a.epName.localeCompare(b.epName);

export interface Viewer { email: string; epm?: string; isAdmin: boolean }
/** Your own reminders: the ones about your EPs, and the ones you made. */
export const isMine = (r: { by: string; owner: string }, me: Viewer) => r.by === me.email || (!!me.epm && r.owner === me.epm);
export const canEdit = (r: { by: string; owner: string }, me: Viewer) => me.isAdmin || isMine(r, me);

export interface ReEvent { date: string; kind: "start" | "end"; ep: CalEp }
/** RE dates. Break APD never left, and Break RE never finished, so those dates are left out. */
export function reEvents(eps: CalEp[]): ReEvent[] {
  return eps.flatMap((ep): ReEvent[] => {
    const k = breakKind(ep.breakTag);
    if (k && k !== "re") return [];
    return [...(ep.start ? [{ date: ep.start, kind: "start" as const, ep }] : []), ...(ep.end && !k ? [{ date: ep.end, kind: "end" as const, ep }] : [])];
  });
}

/** Message for the EP, to paste into WhatsApp. */
export const askText = (r: ReminderView) =>
  `Hi ${r.epName.split(" ")[0]}! Could you please send me ${r.left.length === 1 ? "this document" : "these documents"} by ${nice(r.due)}?\n\n${r.left.map((d) => `- ${d.label}`).join("\n")}\n\nThank you!`;

/** Opens Google Calendar with the reminder filled in, so the phone can notify. Nothing is saved until the person presses Save there. */
export function googleCalendarUrl(r: ReminderView): string {
  const day = (d: string) => d.replace(/-/g, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: `Ask ${r.epName} for documents`, dates: `${day(r.due)}/${day(addDays(r.due, 1))}`, details: [...r.left.map((d) => `- ${d.label}`), r.note ?? ""].filter(Boolean).join("\n") });
  return `https://calendar.google.com/calendar/render?${q}`;
}
