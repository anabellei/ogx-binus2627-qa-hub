import { DEMO, HttpError, ROOT_FOLDER_ID } from "./config";
import { getConfig, updateConfig, type AppConfig, type Member, type Role } from "./appconfig";
import { canRename, cleanEmail } from "./access";
import type { Ctx } from "./auth";
import * as drive from "./drive";
import { sheetIdFromUrl } from "./sheets";

export interface DriveResult { ok: string[]; failed: { label: string; url: string; why: string }[] }
export interface DrivePerson { email: string; name: string; level: string }
export interface TeamView {
  members: Member[]; me: string; role: Role; setup: boolean;
  others: DrivePerson[]; // can open the main folder in Drive but aren't on the team list
  publicLink: boolean; driveError?: string; folderUrl: string;
}

/** Everything a teammate has to be able to open. */
function resources(cfg: AppConfig) {
  const out: { id: string; label: string; url: string }[] = [];
  const add = (id: string, label: string, url: string) => { if (id && !out.some((r) => r.id === id)) out.push({ id, label, url }); };
  add(ROOT_FOLDER_ID, "Main Drive folder", drive.folderUrl(ROOT_FOLDER_ID));
  const sheet = (link: string, label: string) => { const id = sheetIdFromUrl(link); add(id, label, `https://docs.google.com/spreadsheets/d/${id}/edit`); };
  const folder = (link: string, label: string) => { const id = link ? drive.driveIdFromUrl(link) : ""; add(id, label, drive.folderUrl(id)); };
  for (const p of cfg.products) { sheet(p.sheetUrl, `${p.label} tracker sheet`); folder(p.folderUrl, `${p.label} Drive folder`); }
  for (const a of cfg.audits) { sheet(a.quarterlyUrl, `${a.label}: quarterly sheet`); sheet(a.monthlyUrl, `${a.label}: monthly sheet`); folder(a.folderUrl, `${a.label}: Drive folder`); }
  return out;
}

const EDIT = ["owner", "organizer", "fileOrganizer", "writer"];
const same = (p: drive.Permission, email: string) => p.type === "user" && cleanEmail(p.emailAddress ?? "") === email;

async function onEach(cfg: AppConfig, run: (id: string) => Promise<void>): Promise<DriveResult> {
  const res: DriveResult = { ok: [], failed: [] };
  const all = resources(cfg);
  if (DEMO) return { ok: all.map((r) => r.label), failed: [] };
  const one = async (r: (typeof all)[number]) => {
    try { await run(r.id); res.ok.push(r.label); } catch (e) { res.failed.push({ label: r.label, url: r.url, why: (e as Error).message }); }
  };
  await one(all[0]); // main folder first: folders inside it follow automatically
  await Promise.all(all.slice(1).map(one));
  return res;
}
const grantDrive = (token: string, cfg: AppConfig, email: string) => onEach(cfg, async (id) => {
  const has = await drive.listPermissions(token, id).catch(() => [] as drive.Permission[]);
  if (!has.some((p) => same(p, email) && EDIT.includes(p.role))) await drive.shareWith(token, id, email, "writer");
});
const revokeDrive = (token: string, cfg: AppConfig, email: string) => onEach(cfg, async (id) => {
  for (const p of (await drive.listPermissions(token, id)).filter((x) => same(x, email))) {
    if (p.role === "owner") throw new HttpError(400, "They own this file in Google Drive. They have to transfer it to someone else first.");
    await drive.removePermission(token, id, p.id);
  }
});

export async function teamView(c: Ctx): Promise<TeamView> {
  const cfg = await getConfig(c.token, true);
  const view: TeamView = { members: cfg.members, me: cleanEmail(c.user.email), role: c.role, setup: c.setup, others: [], publicLink: false, folderUrl: DEMO ? "#" : drive.folderUrl(ROOT_FOLDER_ID) };
  if (!c.isAdmin) return view;
  if (DEMO) { view.others = cfg.members.some((m) => m.email === "bagas@example.org") ? [] : [{ email: "bagas@example.org", name: "Bagas Nugroho", level: "Can edit" }]; return view; }
  try {
    const perms = await drive.listPermissions(c.token, ROOT_FOLDER_ID);
    view.publicLink = perms.some((p) => p.type === "anyone");
    const ecb = new Set(cfg.audits.flatMap((a) => a.ecbEmails.map(cleanEmail)));
    view.others = perms.filter((p) => p.type === "user" && p.emailAddress)
      .map((p) => ({ email: cleanEmail(p.emailAddress!), name: p.displayName ?? "", level: p.role === "owner" ? "Owns the folder" : EDIT.includes(p.role) ? "Can edit" : "Can view" }))
      .filter((p) => !ecb.has(p.email) && !cfg.members.some((m) => m.email === p.email));
  } catch (e) { view.driveError = (e as Error).message; }
  return view;
}

export type TeamAction = "claim" | "epm" | "rename" | "add" | "role" | "remove" | "transfer" | "grant" | "revoke";
export interface TeamInput { action: TeamAction; email?: string; name?: string; role?: Role; drive?: boolean; epm?: string }

export async function teamAction(c: Ctx, inp: TeamInput): Promise<{ drive?: DriveResult }> {
  const me = cleanEmail(c.user.email), email = cleanEmail(inp.email ?? "");
  const stamp = { addedAt: new Date().toISOString().slice(0, 10), addedBy: me };
  const owner = () => { if (c.role !== "owner") throw new HttpError(403, "Only the owner can do this."); };
  if (inp.action === "claim") {
    await updateConfig(c.token, (cfg) => {
      if (cfg.members.length) throw new HttpError(409, "The team already has an owner. Refresh the page.");
      return { ...cfg, members: [{ email: me, name: c.user.name || me, role: "owner", ...stamp }] };
    });
    return {};
  }
  if (inp.action === "epm") { // everyone may say which EP manager they are
    await updateConfig(c.token, (cfg) => {
      if (!cfg.members.some((m) => m.email === me)) throw new HttpError(404, "Ask an admin to add you on the Team page first.");
      return { ...cfg, members: cfg.members.map((m) => (m.email === me ? { ...m, epm: String(inp.epm ?? "").trim().slice(0, 80) || undefined } : m)) };
    });
    return {};
  }
  if (inp.action === "rename") { // only a label: sign-in uses the email, progress uses the EP manager name in the tracker
    const name = String(inp.name ?? "").trim().slice(0, 80);
    if (!name) throw new HttpError(400, "Please enter a name.");
    await updateConfig(c.token, (cfg) => {
      const m = cfg.members.find((x) => x.email === email);
      if (!m) throw new HttpError(404, "That person isn't on the team list any more. Refresh the page.");
      if (!canRename(c.role, m.role, email === me)) throw new HttpError(403, "You can't change this person's name. Ask the owner.");
      return { ...cfg, members: cfg.members.map((x) => (x.email === email ? { ...x, name } : x)) };
    });
    return {};
  }
  if (!c.isAdmin) throw new HttpError(403, "Only the owner or an admin can manage the team.");
  if (c.setup) throw new HttpError(409, "Set up the team first: one person has to become the owner.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Please enter a full email address, like name@gmail.com.");
  const find = (cfg: AppConfig) => {
    const m = cfg.members.find((x) => x.email === email);
    if (!m) throw new HttpError(404, "That person isn't on the team list any more. Refresh the page.");
    return m;
  };

  switch (inp.action) {
    case "add": {
      const role: Role = inp.role === "admin" ? "admin" : "member";
      if (role === "admin") owner();
      const cfg = await updateConfig(c.token, (x) => {
        if (x.members.some((m) => m.email === email)) throw new HttpError(409, "That person is already on the team.");
        return { ...x, members: [...x.members, { email, name: (inp.name ?? "").trim().slice(0, 80) || email.split("@")[0], role, ...stamp }] };
      });
      return inp.drive === false ? {} : { drive: await grantDrive(c.token, cfg, email) };
    }
    case "role": {
      owner();
      const role: Role = inp.role === "admin" ? "admin" : "member";
      await updateConfig(c.token, (x) => {
        if (find(x).role === "owner") throw new HttpError(400, "Make someone else the owner first.");
        return { ...x, members: x.members.map((m) => (m.email === email ? { ...m, role } : m)) };
      });
      return {};
    }
    case "transfer": {
      owner();
      await updateConfig(c.token, (x) => { find(x); return { ...x, members: x.members.map((m) => (m.email === email ? { ...m, role: "owner" as const } : m.role === "owner" ? { ...m, role: "admin" as const } : m)) }; });
      return {};
    }
    case "remove": {
      const cfg = await updateConfig(c.token, (x) => {
        const m = find(x);
        if (m.role === "owner") throw new HttpError(400, "The owner can't be removed. Make someone else the owner first.");
        if (m.role === "admin" && c.role !== "owner") throw new HttpError(403, "Only the owner can remove an admin.");
        return { ...x, members: x.members.filter((y) => y.email !== email) };
      });
      return inp.drive === false ? {} : { drive: await revokeDrive(c.token, cfg, email) };
    }
    case "grant": { const cfg = await getConfig(c.token, true); find(cfg); return { drive: await grantDrive(c.token, cfg, email) }; }
    case "revoke": {
      const cfg = await getConfig(c.token, true);
      if (email === me || cfg.members.some((m) => m.email === email)) throw new HttpError(400, "This person is on the team. Use Remove instead.");
      return { drive: await revokeDrive(c.token, cfg, email) };
    }
    default: throw new HttpError(400, "Unknown action.");
  }
}
