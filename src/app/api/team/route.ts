import type { NextRequest } from "next/server";
import { getCtx } from "@/lib/auth";
import { errorJson } from "@/lib/service";
import { teamAction, teamView } from "@/lib/team";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const result = await teamAction(await getCtx(req), await req.json());
    // Read the role again: transferring ownership changes your own.
    return Response.json({ ...result, team: await teamView(await getCtx(req)) });
  } catch (e) { return errorJson(e); }
}
