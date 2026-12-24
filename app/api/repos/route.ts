import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { github } from "@/lib/github";
import { getUser } from "@/lib/session";
import { inngest } from "@/inngest/client";

const Body = z.object({ owner: z.string(), name: z.string() });

/** Connect a repository: register a PR webhook, save it, and queue indexing. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  const { owner, name } = parsed.data;

  const octokit = github(user.accessToken);
  const { data: gh } = await octokit.repos.get({ owner, repo: name });
  if (!gh.permissions?.admin) {
    return NextResponse.json({ error: "You need admin access to connect this repository." }, { status: 403 });
  }

  const { data: hook } = await octokit.repos.createWebhook({
    owner,
    repo: name,
    events: ["pull_request"],
    config: {
      url: `${process.env.APP_URL}/api/webhooks/github`,
      content_type: "json",
      secret: process.env.GITHUB_WEBHOOK_SECRET,
    },
  });

  const repo = await db.repository.create({
    data: {
      githubId: gh.id,
      owner,
      name,
      fullName: gh.full_name,
      defaultBranch: gh.default_branch,
      webhookId: hook.id,
      userId: user.id,
    },
  });
  await inngest.send({ name: "repo/index.requested", data: { repositoryId: repo.id } });

  return NextResponse.json({ id: repo.id });
}
