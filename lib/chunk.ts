// Decides which repo files are worth indexing, and how to split them for embedding.

const CODE_EXT = /\.(ts|tsx|js|jsx|mjs|py|go|rs|java|kt|rb|php|cs|cpp|c|h|swift|sql|prisma|md|json|ya?ml|css|html)$/i;
const IGNORED = /(^|\/)(node_modules|dist|build|\.next|vendor|\.git|coverage)\//;
const LOCKFILES = /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.min\.(js|css))$/;

export const MAX_FILE_BYTES = 60_000;
export const MAX_FILES = 150; // keeps indexing fast and cheap for a demo

export function isIndexable(path: string, size = 0) {
  return CODE_EXT.test(path) && !IGNORED.test(path) && !LOCKFILES.test(path) && size <= MAX_FILE_BYTES;
}

export type Chunk = { path: string; startLine: number; text: string };

/** Splits a file into overlapping windows of lines so each chunk stays small but keeps context. */
export function chunkFile(path: string, content: string, size = 60, overlap = 10): Chunk[] {
  const lines = content.split("\n");
  const chunks: Chunk[] = [];
  for (let start = 0; start < lines.length; start += size - overlap) {
    const text = lines.slice(start, start + size).join("\n").trim();
    if (text) chunks.push({ path, startLine: start + 1, text });
    if (start + size >= lines.length) break;
  }
  return chunks;
}
