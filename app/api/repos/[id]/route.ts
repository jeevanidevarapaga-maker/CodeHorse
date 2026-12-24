import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { github } from "@/lib/github";
import { repoIndex } from "@/lib/pinecone";
import { getUser } from "@/lib/session";

/** Disconnect: remove the webhook, wipe the vectors, delete the repo (reviews cascade). */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const repo = await db.repository.findFirst({ where: { id, userId: user.id } });
  if (!repo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (repo.webhookId) {
    await github(user.accessToken)
      .repos.deleteWebhook({ owner: repo.owner, repo: repo.name, hook_id: repo.webhookId })
      .catch(() => {});
  }
  await repoIndex(repo.id).deleteAll().catch(() => {});
  await db.repository.delete({ where: { id: repo.id } });

  return NextResponse.json({ ok: true });
}
