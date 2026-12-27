/** Run with: npm test. Who gets in, who may do what, and what happens in Drive. Google is replaced by a small fake. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { Ctx } from "./auth";
import type { AppConfig, Role } from "./appconfig";

process.env.DRIVE_ROOT_FOLDER_ID = "ROOTROOTROOTROOTROOT"; process.env.DEMO_MODE = "false"; process.env.ALLOWED_EMAILS = "first@x.id";
const SHEET = "SHEETSHEETSHEETSHEETSHEET";
let cfg: AppConfig, folderOwner: string, perms: Record<string, { id: string; type: string; role: string; emailAddress: string }[]>, refuse: string;

// The fake uses the access token as the signed-in email.
globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
  const u = new URL(String(input)), me = (init.headers as Record<string, string>).Authorization.slice(7), method = init.method ?? "GET";
  const json = (x: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(x), { status });
  const perm = /\/files\/([^/]+)\/permissions(?:\/(.+))?$/.exec(u.pathname);
  if (perm) {
    const list = (perms[perm[1]] ??= []);
    if (perm[1] === refuse && method !== "GET") return json({ error: { message: "no" } }, 403);
    if (method === "POST") { const b = JSON.parse(String(init.body)); list.push({ id: "p" + b.emailAddress, type: b.type, role: b.role, emailAddress: b.emailAddress }); return json({}); }
    if (method === "DELETE") { perms[perm[1]] = list.filter((p) => p.id !== perm[2]); return json(null, 204); }
    return json({ permissions: list });
  }
  if (method === "PATCH") { cfg = JSON.parse(String(init.body)); return json({}); }
  if (u.searchParams.get("alt") === "media") return json(cfg);
  if (u.searchParams.get("fields") === "ownedByMe") return json({ ownedByMe: me === folderOwner });
  return json({ files: [{ id: "cfgfile" }] });
}) as typeof fetch;

const fresh = () => { (globalThis as unknown as { __gvCfgCache?: unknown }).__gvCfgCache = undefined; };
const load = async () => ({ ...(await import("./access")), ...(await import("./team")) });
const as = async (email: string): Promise<Ctx> => {
  fresh(); const a = await (await load()).accessFor(email, email);
  return { token: email, user: { name: email, email }, ...a, isAdmin: a.role !== "member" };
};
const act = async (who: string, inp: import("./team").TeamInput) => (await load()).teamAction(await as(who), inp);
const M = (email: string, role: Role) => ({ email, name: email, role });

beforeEach(() => {
  fresh(); folderOwner = "founder@x.id"; refuse = "";
  perms = { ROOTROOTROOTROOTROOT: [{ id: "f", type: "user", role: "owner", emailAddress: "founder@x.id" }], [SHEET]: [] };
  cfg = { products: [{ key: "gv", label: "GV", sheetUrl: `https://docs.google.com/spreadsheets/d/${SHEET}/edit`, folderUrl: "", realPrefix: "3.0", prepPrefix: "2.1", auditTab: "OGV" }], audits: [], rules: { optional: [], multi: [] }, handover: [], members: [M("own@x.id", "owner"), M("adm@x.id", "admin"), M("mem@x.id", "member")] };
});

test("only listed people get in, and the folder owner is the safety net", async () => {
  assert.equal((await as("MEM@x.id")).role, "member");
  assert.equal((await as("founder@x.id")).role, "owner");
  await assert.rejects(as("stranger@x.id"), /isn't on the team list/);
});
test("before setup, ALLOWED_EMAILS is respected", async () => {
  cfg.members = [];
  assert.equal((await as("first@x.id")).setup, true);
  await assert.rejects(as("stranger@x.id"), /isn't allowed/);
  await act("first@x.id", { action: "claim" });
  assert.deepEqual(cfg.members.map((m) => [m.email, m.role]), [["first@x.id", "owner"]]);
  await assert.rejects(act("founder@x.id", { action: "claim" }), /already has an owner/);
});
test("adding shares Drive, removing takes it away again", async () => {
  const r = await act("adm@x.id", { action: "add", email: " New@X.id ", role: "member" });
  assert.equal(r.drive?.ok.length, 2);
  assert.ok(perms[SHEET].some((p) => p.emailAddress === "new@x.id" && p.role === "writer"));
  assert.equal((await as("new@x.id")).role, "member");
  await act("adm@x.id", { action: "remove", email: "new@x.id" });
  assert.ok(!perms[SHEET].length && perms.ROOTROOTROOTROOTROOT.length === 1);
  await assert.rejects(as("new@x.id"), /isn't on the team list/);
});
test("a refused Drive change is reported, not hidden", async () => {
  refuse = SHEET;
  const r = await act("own@x.id", { action: "add", email: "new@x.id" });
  assert.deepEqual(r.drive?.failed.map((f) => f.label), ["GV tracker sheet"]);
});
test("roles are enforced", async () => {
  await assert.rejects(act("mem@x.id", { action: "add", email: "z@x.id" }), /owner or an admin/);
  await assert.rejects(act("adm@x.id", { action: "add", email: "z@x.id", role: "admin" }), /Only the owner/);
  await assert.rejects(act("adm@x.id", { action: "transfer", email: "adm@x.id" }), /Only the owner/);
  await assert.rejects(act("adm@x.id", { action: "remove", email: "own@x.id" }), /can't be removed/);
  await assert.rejects(act("own@x.id", { action: "role", email: "own@x.id", role: "member" }), /someone else the owner/);
  await assert.rejects(act("own@x.id", { action: "revoke", email: "mem@x.id" }), /Use Remove/);
});
test("ownership moves to exactly one person", async () => {
  await act("own@x.id", { action: "transfer", email: "adm@x.id" });
  assert.deepEqual(cfg.members.filter((m) => m.role === "owner").map((m) => m.email), ["adm@x.id"]);
  assert.equal((await as("own@x.id")).role, "admin");
});
test("everyone may say which EP manager they are, and only for themselves", async () => {
  await act("mem@x.id", { action: "epm", epm: " Bimo Santika ", email: "own@x.id" });
  assert.deepEqual(cfg.members.map((m) => m.epm), [undefined, undefined, "Bimo Santika"]);
  await assert.rejects(act("founder@x.id", { action: "epm", epm: "Bimo Santika" }), /Ask an admin/);
});
test("names can be edited without touching access or the EP manager link", async () => {
  cfg.members[2].epm = "Bimo Santika";
  await act("own@x.id", { action: "rename", email: "adm@x.id", name: "  Laras Anindya " });
  await act("adm@x.id", { action: "rename", email: "mem@x.id", name: "Bimo" });
  await act("mem@x.id", { action: "rename", email: "mem@x.id", name: "Bimo S" });
  assert.deepEqual(cfg.members.map((m) => [m.name, m.role, m.epm]), [["own@x.id", "owner", undefined], ["Laras Anindya", "admin", undefined], ["Bimo S", "member", "Bimo Santika"]]);
  await assert.rejects(act("mem@x.id", { action: "rename", email: "adm@x.id", name: "x" }), /can't change/);
  await assert.rejects(act("adm@x.id", { action: "rename", email: "own@x.id", name: "x" }), /can't change/);
  await assert.rejects(act("own@x.id", { action: "rename", email: "mem@x.id", name: "  " }), /enter a name/);
});
