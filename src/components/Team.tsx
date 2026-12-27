"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Crown, FolderSync, Loader2, Pencil, Shield, UserPlus, UserRound } from "lucide-react";
import type { DriveResult, TeamInput, TeamView } from "@/lib/team";
import type { Member } from "@/lib/appconfig";
import { Avatar, Chip, Dialog, cn } from "./ui";

const ROLES = {
  owner: { label: "Owner", icon: Crown, text: "Everything, including choosing admins and handing over ownership. There is one owner." },
  admin: { label: "Admin", icon: Shield, text: "Adds and removes members, changes Setup, shares and locks audits." },
  member: { label: "Member", icon: UserRound, text: "Uploads documents and fills audits." },
} as const;
type Ask = { kind: "remove" | "transfer" | "revoke"; email: string; name: string };

export default function Team({ initial }: { initial: TeamView }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [email, setEmail] = useState(""); const [name, setName] = useState(""); const [role, setRole] = useState<"member" | "admin">("member");
  const [busy, setBusy] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [alsoDrive, setAlsoDrive] = useState(true);
  const [note, setNote] = useState<{ ok: boolean; text: string; drive?: DriveResult } | null>(null);
  const isAdmin = t.role !== "member" && !t.setup, isOwner = t.role === "owner";

  const run = async (inp: TeamInput, done: string) => {
    setBusy(inp.action + (inp.email ?? "")); setNote(null);
    try {
      const r = await fetch("/api/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(inp) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setT(j.team); setNote({ ok: !j.drive?.failed.length, text: done, drive: j.drive }); router.refresh();
      return true;
    } catch (e) { setNote({ ok: false, text: (e as Error).message }); return false; } finally { setBusy(""); setAsk(null); }
  };
  const add = async (e: React.FormEvent) => { e.preventDefault(); if (await run({ action: "add", email, name, role }, `${name || email} is on the team and can sign in now.`)) { setEmail(""); setName(""); setRole("member"); } };

  if (t.setup) return (
    <div className="page max-w-3xl">
      <h1 className="text-3xl font-black text-ink">Team</h1>
      <div className="card mt-6 p-7">
        <Crown className="text-amber-500" size={30} />
        <h2 className="mt-3 text-xl font-black text-ink">Set up the team list</h2>
        <p className="mt-2 text-sm text-ink2">Right now, anyone who can open the main Drive folder can use this app. Become the owner to choose who gets in.</p>
        <p className="mt-2 text-sm text-ink2"><b>After this, only people on the list can sign in.</b> The next screen shows who already has Drive access, so you can add them in one click.</p>
        <button onClick={() => run({ action: "claim" }, "You are the owner. Now add your teammates.")} disabled={!!busy} className="btn-primary mt-5">{busy && <Loader2 size={15} className="animate-spin" />}Become the owner</button>
        {note && <p className="mt-3 text-sm text-red-700" role="alert">{note.text}</p>}
      </div>
    </div>
  );

  return (
    <div className="page max-w-4xl">
      <h1 className="text-3xl font-black text-ink">Team</h1>
      <p className="mt-1 text-sm text-muted">Who can use this app, and what they can do</p>

      {note && (
        <div role="status" className={cn("mt-4 rounded-2xl p-4 text-sm", note.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>
          <p className="flex items-start gap-2 font-bold">{note.ok ? <CheckCircle2 size={17} className="shrink-0" /> : <AlertTriangle size={17} className="shrink-0" />}{note.text}</p>
          {note.drive && note.drive.ok.length > 0 && <p className="mt-1 pl-6">Google Drive updated: {note.drive.ok.join(", ")}.</p>}
          {!!note.drive?.failed.length && <div className="mt-2 pl-6"><p>Google didn't allow this for the items below. Open each one and use its Share button:</p>
            <ul className="mt-1 list-disc pl-5">{note.drive.failed.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noreferrer" className="font-bold underline">{f.label}</a> ({f.why})</li>)}</ul></div>}
        </div>
      )}

      {isAdmin && (
        <form onSubmit={add} className="card mt-5 p-5">
          <h2 className="font-black text-ink">Add someone</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_1fr_auto_auto] sm:items-end">
            <label className="text-sm font-bold text-ink2">Google email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" className="field mt-1 font-normal" /></label>
            <label className="text-sm font-bold text-ink2">Name<input value={name} onChange={(e) => setName(e.target.value)} className="field mt-1 font-normal" /></label>
            <label className="text-sm font-bold text-ink2">Role<select value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")} className="field mt-1 font-normal"><option value="member">Member</option>{isOwner && <option value="admin">Admin</option>}</select></label>
            <button disabled={!!busy} className="btn-primary">{busy.startsWith("add") ? <Loader2 size={15} className="animate-spin" /> : <UserPlus size={15} />}Add</button>
          </div>
          <p className="mt-3 text-sm text-muted">They also get edit access to the Drive folders and sheets from Setup. Google sends no email, so send them the link to this site yourself.</p>
        </form>
      )}

      <ul className="card mt-5 divide-y divide-line">
        {[...t.members].sort((a, b) => ["owner", "admin", "member"].indexOf(a.role) - ["owner", "admin", "member"].indexOf(b.role)).map((m) => (
          <Row key={m.email} m={m} me={m.email === t.me} isOwner={isOwner} isAdmin={isAdmin} busy={busy}
            onRename={(n) => run({ action: "rename", email: m.email, name: n }, `Name changed to ${n}.`)}
            onRole={(r) => run({ action: "role", email: m.email, role: r }, `${m.name} is now ${r === "admin" ? "an admin" : "a member"}.`)}
            onGrant={() => run({ action: "grant", email: m.email }, `Checked Drive access for ${m.name}.`)}
            onAsk={(kind) => { setAlsoDrive(true); setAsk({ kind, email: m.email, name: m.name }); }} />
        ))}
      </ul>

      {isAdmin && t.publicLink && <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900"><b>The main Drive folder is open to anyone who has its link.</b> Removing someone here doesn't close that link. In Drive, open Share and change General access to Restricted. <a className="font-bold underline" href={t.folderUrl} target="_blank" rel="noreferrer">Open the folder</a></p>}
      {isAdmin && t.driveError && <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">Couldn't check who has Drive access: {t.driveError}</p>}

      {isAdmin && t.others.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-black text-ink">In Google Drive, but not on the team</h2>
          <p className="text-sm text-muted">These people can open the main Drive folder but can't use this app. Old members often show up here.</p>
          <ul className="card mt-3 divide-y divide-line">
            {t.others.map((p) => (
              <li key={p.email} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1 basis-52"><div className="truncate font-bold text-ink">{p.name || p.email}</div><div className="truncate text-sm text-muted">{p.email}</div></div>
                <Chip>{p.level}</Chip>
                <button disabled={!!busy} onClick={() => run({ action: "add", email: p.email, name: p.name, role: "member" }, `${p.name || p.email} is on the team.`)} className="btn-plain btn-sm">Add to team</button>
                {p.level !== "Owns the folder" && <button disabled={!!busy} onClick={() => setAsk({ kind: "revoke", email: p.email, name: p.name || p.email })} className="btn-plain btn-sm text-red-700">Remove from Drive</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-black text-ink">What each role can do</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">{Object.values(ROLES).map((r) => <li key={r.label} className="rounded-3xl bg-soft p-5"><r.icon size={20} className="text-link" /><div className="mt-2 font-black text-ink">{r.label}</div><p className="mt-1 text-sm text-ink2">{r.text}</p></li>)}</ul>
      </section>

      {ask && (
        <Dialog title={ask.kind === "transfer" ? `Make ${ask.name} the owner?` : ask.kind === "remove" ? `Remove ${ask.name}?` : `Remove ${ask.name} from Drive?`} onClose={() => setAsk(null)}>
          {ask.kind === "transfer" && <p className="text-sm text-ink2">They will control the team list and you become an admin. Only they can change this back. The Drive files keep their current owner, see Guide & handover for that step.</p>}
          {ask.kind === "remove" && <>
            <p className="text-sm text-ink2">They can no longer use this app. Everything they uploaded stays.</p>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-ink2"><input type="checkbox" checked={alsoDrive} onChange={(e) => setAlsoDrive(e.target.checked)} className="mt-0.5 h-4 w-4" />Also remove their access to the Drive folders and sheets (recommended)</label></>}
          {ask.kind === "revoke" && <p className="text-sm text-ink2">They lose access to the main Drive folder and every folder and sheet listed in Setup. No files are deleted.</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setAsk(null)} className="btn-plain">Cancel</button>
            <button disabled={!!busy} className={ask.kind === "transfer" ? "btn-primary" : "btn-danger"}
              onClick={() => ask.kind === "transfer" ? run({ action: "transfer", email: ask.email }, `${ask.name} is now the owner.`) : ask.kind === "remove" ? run({ action: "remove", email: ask.email, drive: alsoDrive }, `${ask.name} was removed.`) : run({ action: "revoke", email: ask.email }, `${ask.name} was removed from Drive.`)}>
              {busy && <Loader2 size={15} className="animate-spin" />}{ask.kind === "transfer" ? "Make owner" : "Remove"}</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Row({ m, me, isOwner, isAdmin, busy, onRename, onRole, onGrant, onAsk }: {
  m: Member; me: boolean; isOwner: boolean; isAdmin: boolean; busy: string; onRename: (name: string) => Promise<boolean>; onRole: (r: "member" | "admin") => void; onGrant: () => void; onAsk: (k: "remove" | "transfer") => void;
}) {
  const R = ROLES[m.role];
  const [draft, setDraft] = useState<string | null>(null);
  const canName = me || isOwner || (isAdmin && m.role === "member");
  const save = async (e: React.FormEvent) => { e.preventDefault(); const n = draft?.trim(); if (!n) return; if (n === m.name || await onRename(n)) setDraft(null); };
  const canRemove = m.role !== "owner" && (isOwner || (isAdmin && m.role === "member"));
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-4">
      <Avatar name={m.name} size={38} />
      <div className="min-w-0 flex-1 basis-52">
        {draft === null
          ? <div className="flex items-center gap-1"><span className="truncate font-bold text-ink">{m.name}{me && <span className="font-normal text-muted"> (you)</span>}</span>
            {canName && <button onClick={() => setDraft(m.name)} disabled={!!busy} aria-label={`Edit name of ${m.name}`} title="Edit name" className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-soft hover:text-ink"><Pencil size={14} /></button>}</div>
          : <form onSubmit={save} className="mb-1 flex flex-wrap items-center gap-2">
            <input autoFocus required maxLength={80} aria-label="Name" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }} className="field min-w-0 max-w-56 flex-1" />
            <button disabled={!!busy || !draft.trim()} className="btn-primary btn-sm">{busy === "rename" + m.email && <Loader2 size={13} className="animate-spin" />}Save</button>
            <button type="button" onClick={() => setDraft(null)} className="btn-plain btn-sm">Cancel</button></form>}
        <div className="truncate text-sm text-muted">{m.email}</div>
      </div>
      {isOwner && m.role !== "owner"
        ? <select aria-label={`Role of ${m.name}`} value={m.role} disabled={!!busy} onChange={(e) => onRole(e.target.value as "member" | "admin")} className="rounded-xl border border-line bg-surface px-3 py-1.5 text-sm"><option value="member">Member</option><option value="admin">Admin</option></select>
        : <Chip tone={m.role === "owner" ? "blue" : "slate"}><R.icon size={12} />{R.label}</Chip>}
      {isAdmin && <button onClick={onGrant} disabled={!!busy} title="Shares the Drive folders and sheets from Setup with this person again" className="btn-plain btn-sm">{busy === "grant" + m.email ? <Loader2 size={13} className="animate-spin" /> : <FolderSync size={13} />}Fix Drive access</button>}
      {isOwner && m.role !== "owner" && <button onClick={() => onAsk("transfer")} disabled={!!busy} className="btn-plain btn-sm">Make owner</button>}
      {canRemove && <button onClick={() => onAsk("remove")} disabled={!!busy} className="btn-plain btn-sm text-red-700">Remove</button>}
    </li>
  );
}
