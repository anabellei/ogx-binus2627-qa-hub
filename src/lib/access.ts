import { ALLOWED_DOMAINS, ALLOWED_EMAILS, DEMO, HttpError, ROOT_FOLDER_ID } from "./config";
import { getConfig, type Role } from "./appconfig";
import { ownedByMe } from "./drive";

export const cleanEmail = (e: string) => e.trim().toLowerCase();
/** Your own name, everyone's if you're the owner, and members' names if you're an admin. */
export const canRename = (mine: Role, theirs: Role, self: boolean) => self || mine === "owner" || (mine === "admin" && theirs === "member");
const folderOwner = new Map<string, { at: number; yes: boolean }>();

/**
 * Who may use the app, and as what.
 * 1. The team list on the Team page decides.
 * 2. Safety net: whoever OWNS the main Drive folder always gets in as owner, so the team can't lock itself out.
 * 3. Before a team list exists, anyone who can open the main Drive folder may enter
 *    (limited by ALLOWED_EMAILS / ALLOWED_EMAIL_DOMAINS when those are set).
 */
export async function accessFor(token: string, rawEmail: string): Promise<{ role: Role; setup: boolean }> {
  if (DEMO) return { role: "owner", setup: false };
  const email = cleanEmail(rawEmail);
  const cfg = await getConfig(token);
  if (!cfg.members.length) {
    const limited = ALLOWED_EMAILS.length || ALLOWED_DOMAINS.length;
    if (limited && !ALLOWED_EMAILS.includes(email) && !ALLOWED_DOMAINS.some((d) => email.endsWith("@" + d)))
      throw new HttpError(403, "This account isn't allowed to use the app. Ask the app owner to add you.", "not-on-team");
    return { role: "admin", setup: true };
  }
  const m = cfg.members.find((x) => x.email === email);
  if (m) return { role: m.role, setup: false };
  let hit = folderOwner.get(email);
  if (!hit || Date.now() - hit.at > 10 * 60_000) {
    hit = { at: Date.now(), yes: await ownedByMe(token, ROOT_FOLDER_ID).catch(() => false) };
    folderOwner.set(email, hit);
  }
  if (hit.yes) return { role: "owner", setup: false };
  throw new HttpError(403, `${email} isn't on the team list. Ask the app owner or an admin to add you on the Team page.`, "not-on-team");
}
