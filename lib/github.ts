import { Octokit } from "@octokit/rest";
import { createHmac, timingSafeEqual } from "crypto";

export const github = (token: string) => new Octokit({ auth: token });

/** Verifies the X-Hub-Signature-256 header GitHub attaches to every webhook. */
export function verifyWebhook(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const expected =
    "sha256=" + createHmac("sha256", process.env.GITHUB_WEBHOOK_SECRET!).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function getPullRequestDiff(token: string, owner: string, repo: string, pull_number: number) {
  const res = await github(token).pulls.get({
    owner,
    repo,
    pull_number,
    mediaType: { format: "diff" },
  });
  return res.data as unknown as string;
}
