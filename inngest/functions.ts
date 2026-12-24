import { db } from "@/lib/db";
import { github, getPullRequestDiff } from "@/lib/github";
import { generate } from "@/lib/gemini";
import { repoIndex } from "@/lib/pinecone";
import { isIndexable, MAX_FILES } from "@/lib/chunk";
import { indexFiles, retrieveContext } from "@/lib/rag";
import { buildReviewPrompt } from "@/lib/prompt";
import { inngest } from "./client";

/**
 * repo/index.requested -> build the RAG index for a repository.
 * Each batch is its own step, so a failure retries only that batch.
 */
export const indexRepository = inngest.createFunction(
  {
    id: "index-repository",
    concurrency: { limit: 2 },
    retries: 2,
    onFailure: async ({ event }) => {
      await db.repository.update({
        where: { id: event.data.event.data.repositoryId },
        data: { indexStatus: "FAILED" },
      });
    },
  },
  { event: "repo/index.requested" },
  async ({ event, step }) => {
    const { repositoryId } = event.data as { repositoryId: string };

    const files = await step.run("list-files", async () => {
      const repo = await db.repository.update({
        where: { id: repositoryId },
        data: { indexStatus: "INDEXING", filesIndexed: 0 },
        include: { user: true },
      });
      try {
        await repoIndex(repositoryId).deleteAll(); // start from a clean namespace
      } catch {}
      const { data } = await github(repo.user.accessToken).git.getTree({
        owner: repo.owner,
        repo: repo.name,
        tree_sha: repo.defaultBranch,
        recursive: "true",
      });
      return data.tree
        .filter((f) => f.type === "blob" && f.path && f.sha && isIndexable(f.path, f.size))
        .slice(0, MAX_FILES)
        .map((f) => ({ path: f.path!, sha: f.sha! }));
    });

    const BATCH = 10;
    for (let i = 0; i < files.length; i += BATCH) {
      await step.run(`index-batch-${i / BATCH}`, async () => {
        const repo = await db.repository.findUniqueOrThrow({
          where: { id: repositoryId },
          include: { user: true },
        });
        const octokit = github(repo.user.accessToken);
        const loaded = await Promise.all(
          files.slice(i, i + BATCH).map(async (f) => {
            const { data } = await octokit.git.getBlob({ owner: repo.owner, repo: repo.name, file_sha: f.sha });
            return { path: f.path, content: Buffer.from(data.content, "base64").toString("utf8") };
          }),
        );
        await indexFiles(repositoryId, loaded);
        await db.repository.update({
          where: { id: repositoryId },
          data: { filesIndexed: { increment: loaded.length } },
        });
      });
    }

    await step.run("mark-ready", () =>
      db.repository.update({ where: { id: repositoryId }, data: { indexStatus: "READY" } }),
    );
    return { files: files.length };
  },
);

/**
 * pr/review.requested -> fetch diff, retrieve related code, ask Gemini, post the comment.
 */
export const reviewPullRequest = inngest.createFunction(
  {
    id: "review-pull-request",
    concurrency: { limit: 3 },
    retries: 2,
    onFailure: async ({ event, error }) => {
      await db.review.update({
        where: { id: event.data.event.data.reviewId },
        data: { status: "FAILED", error: error.message.slice(0, 500) },
      });
    },
  },
  { event: "pr/review.requested" },
  async ({ event, step }) => {
    const { reviewId } = event.data as { reviewId: string };

    const review = await step.run("load-review", () =>
      db.review.findUniqueOrThrow({
        where: { id: reviewId },
        include: { repository: { include: { user: true } } },
      }),
    );
    const { repository: repo } = review;
    const token = repo.user.accessToken;

    const diff = await step.run("fetch-diff", () =>
      getPullRequestDiff(token, repo.owner, repo.name, review.prNumber),
    );

    const context = await step.run("retrieve-context", async () => {
      const changed = [...diff.matchAll(/^diff --git a\/(\S+) b\//gm)].map((m) => m[1]);
      const query = `${review.prTitle}\n${changed.join("\n")}\n${diff.slice(0, 4000)}`;
      return retrieveContext(repo.id, query, changed);
    });

    const body = await step.run("generate-review", async () => {
      const { data: pr } = await github(token).pulls.get({
        owner: repo.owner,
        repo: repo.name,
        pull_number: review.prNumber,
      });
      return generate(
        buildReviewPrompt({
          repo: repo.fullName,
          title: review.prTitle,
          description: pr.body ?? "",
          diff,
          context,
        }),
      );
    });

    const commentUrl = await step.run("post-comment", async () => {
      const { data } = await github(token).issues.createComment({
        owner: repo.owner,
        repo: repo.name,
        issue_number: review.prNumber,
        body: `## CodeHorse review\n\n${body}`,
      });
      return data.html_url;
    });

    await step.run("save-review", () =>
      db.review.update({
        where: { id: reviewId },
        data: { status: "COMPLETED", body, commentUrl, completedAt: new Date() },
      }),
    );
  },
);

export const functions = [indexRepository, reviewPullRequest];
