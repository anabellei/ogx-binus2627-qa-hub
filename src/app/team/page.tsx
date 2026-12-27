import ErrorPanel from "@/components/ErrorPanel";
import Team from "@/components/Team";
import { getCtx } from "@/lib/auth";
import { teamView } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  try { return <Team initial={await teamView(await getCtx())} />; }
  catch (e) { return <ErrorPanel message={(e as Error).message} title="Couldn't load the team" />; }
}
