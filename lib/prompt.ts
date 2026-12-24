import type { CodeContext } from "./rag";

const MAX_DIFF_CHARS = 40_000;

export function buildReviewPrompt(opts: {
  repo: string;
  title: string;
  description: string;
  diff: string;
  context: CodeContext[];
}) {
  const diff =
    opts.diff.length > MAX_DIFF_CHARS
      ? opts.diff.slice(0, MAX_DIFF_CHARS) + "\n... (diff truncated)"
      : opts.diff;

  const context = opts.context.length
    ? opts.context.map((c) => `--- ${c.path} (from line ${c.startLine})\n${c.text}`).join("\n\n")
    : "(no related code found)";

  return `You are a senior engineer reviewing a pull request for ${opts.repo}.

PR title: ${opts.title}
PR description: ${opts.description || "(none)"}

## Related code from elsewhere in the repository
Use this to check the change fits existing patterns, helpers and conventions.
${context}

## Diff under review
${diff}

Write the review in GitHub-flavoured Markdown with exactly these sections:
### Summary
Two or three sentences on what the PR does.
### Walkthrough
A short list of changed files and what changed in each.
### Issues
Real bugs, security problems or risky logic. For each: file, severity (high/medium/low) and why. Write "None found." if there are none.
### Suggestions
Concrete improvements, referencing the related code above where relevant.

Be specific and concise. Do not invent files or APIs that are not shown.`;
}
