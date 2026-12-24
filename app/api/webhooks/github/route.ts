import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhook } from "@/lib/github";
import { inngest } from "@/inngest/client";

const REVIEW_ACTIONS = ["opened", "synchronize", "reopened"];

export async function POST(req: Request) {
  const raw = await req.text(); // the signature is computed over the raw body
  if (!verifyWebhook(raw, req.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  const event = req.headers.get("x-github-event");
  if (event === "ping") return NextResponse.json({ ok: true });
  if (event !== "pull_request") return NextResponse.json({ ignored: true });

  const payload = JSON.parse(raw);
  if (!REVIEW_ACTIONS.includes(payload.action) || payload.pull_request.draft) {
    return NextResponse.json({ ignored: true });
  }

  const repo = await db.repository.findUnique({ where: { githubId: payload.repository.id } });
  if (!repo) return NextResponse.json({ ignored: true });

  const review = await db.review.create({
    data: {
      repositoryId: repo.id,
      prNumber: payload.pull_request.number,
      prTitle: payload.pull_request.title,
      prUrl: payload.pull_request.html_url,
    },
  });

  // Respond fast; the slow work (diff, RAG, LLM, comment) happens in Inngest.
  await inngest.send({ name: "pr/review.requested", data: { reviewId: review.id } });
  return NextResponse.json({ queued: review.id });
}
