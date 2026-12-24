import { createHash } from "crypto";
import { chunkFile } from "./chunk";
import { embed } from "./gemini";
import { repoIndex } from "./pinecone";

const vectorId = (path: string, startLine: number) =>
  createHash("sha1").update(`${path}:${startLine}`).digest("hex");

/** Index step: chunk files -> embed -> upsert into the repo's Pinecone namespace. */
export async function indexFiles(repositoryId: string, files: { path: string; content: string }[]) {
  const chunks = files.flatMap((f) => chunkFile(f.path, f.content));
  if (chunks.length === 0) return 0;

  const vectors = await embed(
    chunks.map((c) => `File: ${c.path}\n${c.text}`),
    "document",
  );
  const records = chunks.map((c, i) => ({
    id: vectorId(c.path, c.startLine),
    values: vectors[i],
    metadata: { path: c.path, startLine: c.startLine, text: c.text.slice(0, 3000) },
  }));

  const index = repoIndex(repositoryId);
  for (let i = 0; i < records.length; i += 100) await index.upsert(records.slice(i, i + 100));
  return chunks.length;
}

export type CodeContext = { path: string; startLine: number; text: string };

/** Retrieve step: find code elsewhere in the repo that is semantically related to the diff. */
export async function retrieveContext(
  repositoryId: string,
  query: string,
  excludePaths: string[],
  limit = 6,
): Promise<CodeContext[]> {
  const [vector] = await embed([query], "query");
  const res = await repoIndex(repositoryId).query({ vector, topK: limit + 8, includeMetadata: true });
  return (res.matches ?? [])
    .map((m) => m.metadata as unknown as CodeContext)
    .filter((m) => m && !excludePaths.includes(m.path)) // the diff already shows the changed files
    .slice(0, limit);
}
