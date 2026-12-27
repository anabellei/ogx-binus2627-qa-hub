/** Saved reminders. They live in their own file in the main Drive folder, so they never touch the settings. */
import { DEMO, HttpError, ROOT_FOLDER_ID } from "./config";
import type { Ctx } from "./auth";
import { cleanEmail } from "./access";
import { getConfig } from "./appconfig";
import { addDays, canEdit, isDay, matchEpm, epmNames, toCalEps, todayWib, viewReminder, type CalEp, type Reminder, type Viewer } from "./calendar";
import { readJsonFile, writeJsonFile } from "./drive";
import { productCtx, snapshot } from "./service";

const FILE = "_qa-hub-reminders.json";
const g = globalThis as unknown as { __gvRem?: Reminder[]; __gvRemLock?: Promise<unknown> };

function demoReminders(): Reminder[] {
  const t = todayWib(), base = { product: "gv", by: "demo@example.org", byName: "Dina Kusuma", epm: "Dina Kusuma", createdAt: t };
  return [
    { ...base, id: "demo1", ep: "anya-prasetyo", epName: "Anya Prasetyo", due: addDays(t, -1), docs: [{ key: "invitation-letter", label: "Invitation Letter" }, { key: "testimonial-content", label: "Testimonial Content" }] },
    { ...base, id: "demo2", ep: "yoga-pratama", epName: "Yoga Pratama", due: addDays(t, 3), docs: [{ key: "passport", label: "Passport" }, { key: "flight-ticket", label: "Flight Ticket" }], note: "Needs it before the visa appointment" },
  ];
}

async function read(token: string) {
  if (DEMO) return { id: null, list: (g.__gvRem ??= demoReminders()) };
  const f = await readJsonFile<{ reminders?: Reminder[] }>(token, ROOT_FOLDER_ID, FILE);
  return { id: f?.id ?? null, list: f?.data.reminders ?? [] };
}
export const listReminders = async (token: string) => (await read(token)).list;

/** Read the newest list, change it, save it. Changes wait for each other, so two quick clicks can't overwrite one another. */
async function update(token: string, change: (list: Reminder[]) => Reminder[]): Promise<Reminder[]> {
  const run = async () => {
    const { id, list } = await read(token);
    const next = change(list);
    if (DEMO) g.__gvRem = next; else await writeJsonFile(token, ROOT_FOLDER_ID, FILE, id, { reminders: next });
    return next;
  };
  const p = (g.__gvRemLock ?? Promise.resolve()).then(run, run);
  g.__gvRemLock = p.catch(() => undefined);
  return p;
}

/** All EPs with their RE dates. One broken tracker must not hide the others. */
export async function calendarEps(token: string, only?: string[]): Promise<{ eps: CalEp[]; errors: string[] }> {
  const cfg = await getConfig(token), errors: string[] = [];
  const parts = await Promise.all(cfg.products.filter((p) => !only || only.includes(p.key)).map(async (p) => {
    try { const s = await snapshot(token, await productCtx(token, p.key)); return toCalEps(s.eps, s.items, p); }
    catch (e) { errors.push(`${p.label}: ${(e as Error).message}`); return []; }
  }));
  return { eps: parts.flat(), errors };
}

/** The name this person picked for themselves, if any. */
export async function savedEpm(c: Ctx) {
  const m = (await getConfig(c.token)).members.find((x) => x.email === cleanEmail(c.user.email));
  return { onList: !!m, epm: m?.epm, name: c.user.name || m?.name || "" };
}
export async function viewerOf(c: Ctx, eps: { responsible: string }[]): Promise<Viewer> {
  return { email: cleanEmail(c.user.email), epm: matchEpm(epmNames(eps), await savedEpm(c)), isAdmin: c.isAdmin };
}

export interface ReminderInput { action: "save" | "asked" | "close" | "reopen" | "delete"; id?: string; product?: string; ep?: string; docs?: string[]; due?: string; note?: string }

export async function reminderAction(c: Ctx, inp: ReminderInput): Promise<Reminder[]> {
  const today = todayWib();
  const { eps } = await calendarEps(c.token);
  const me = await viewerOf(c, eps);
  const mayEdit = (r?: Reminder): Reminder => {
    if (!r) throw new HttpError(404, "This reminder was already deleted. Refresh the page.");
    if (!canEdit(viewReminder(r, eps, today), me)) throw new HttpError(403, "Only the EP manager, the person who made this reminder, or an admin can change it.");
    return r;
  };

  if (inp.action === "save") {
    const ep = eps.find((e) => e.product === inp.product && e.key === inp.ep);
    if (!ep) throw new HttpError(404, "Choose an EP from the list.");
    if (!isDay(inp.due)) throw new HttpError(400, "Choose a date.");
    const docs = ep.docs.filter((d) => (inp.docs ?? []).includes(d.key)).map(({ key, label }) => ({ key, label }));
    const note = String(inp.note ?? "").trim().slice(0, 300) || undefined;
    if (!docs.length && !note) throw new HttpError(400, "Choose at least one document, or write a note.");
    const fields = { product: ep.product, ep: ep.key, epName: ep.name, epm: ep.responsible, docs, due: inp.due, note };
    return update(c.token, (list) => {
      if (inp.id) { mayEdit(list.find((r) => r.id === inp.id)); return list.map((r) => (r.id === inp.id ? { ...r, ...fields, closed: undefined } : r)); }
      return [...list, { ...fields, id: crypto.randomUUID(), by: me.email, byName: c.user.name || me.email, createdAt: today }];
    });
  }
  const patch: Partial<Reminder> | null = inp.action === "asked" ? { asked: today } : inp.action === "close" ? { closed: today } : inp.action === "reopen" ? { closed: undefined, asked: undefined } : null;
  if (!patch && inp.action !== "delete") throw new HttpError(400, "Unknown action.");
  return update(c.token, (list) => {
    mayEdit(list.find((r) => r.id === inp.id));
    return patch ? list.map((r) => (r.id === inp.id ? { ...r, ...patch } : r)) : list.filter((r) => r.id !== inp.id);
  });
}
