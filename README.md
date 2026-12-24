# CodeHorse

AI code reviews for GitHub pull requests that understand the rest of your repository.

Connect a repo → CodeHorse indexes it into a vector database → every new pull request is reviewed by Gemini
with the most relevant existing code as context → the review is posted as a PR comment and saved in a history.

## How it works

```
 GitHub PR opened/updated
        │  webhook (HMAC verified)
        ▼
 /api/webhooks/github ── create Review(PENDING) ── send "pr/review.requested"
                                                         │
                                  Inngest (async, retried, concurrency-limited)
                                                         ▼
   fetch diff ─► embed diff ─► query Pinecone ─► Gemini 2.5 Flash ─► post GitHub comment ─► save review
                                   ▲
 Connect repo ─► "repo/index.requested" ─► list files ─► chunk ─► embed (Gemini) ─► upsert (Pinecone)
```

| Concern | Where |
|---|---|
| GitHub OAuth + signed-cookie session | `app/api/auth/*`, `lib/session.ts` |
| Repository connect / disconnect (creates / removes webhook) | `app/api/repos/*` |
| Webhook intake + signature check | `app/api/webhooks/github/route.ts`, `lib/github.ts` |
| Background workflows | `inngest/functions.ts` |
| RAG: chunking, embeddings, retrieval | `lib/chunk.ts`, `lib/rag.ts`, `lib/gemini.ts`, `lib/pinecone.ts` |
| Prompt | `lib/prompt.ts` |
| Data model | `prisma/schema.prisma` |

Design choices worth knowing:
- **One Pinecone namespace per repository** — isolation, and disconnecting is one `deleteAll()`.
- **Retrieval excludes files already in the diff** — the model sees the change plus *other* code it should be consistent with.
- **Webhook returns immediately**; all slow work runs in Inngest steps so one failing step retries alone, and a final failure marks the review `FAILED`.
- Indexing is capped (`MAX_FILES` in `lib/chunk.ts`) to stay quick and cheap.

## Setup

1. **Install and start Postgres**
   ```bash
   npm install
   docker compose up -d
   cp .env.example .env
   npm run db:push
   ```
2. **GitHub OAuth App** — https://github.com/settings/developers → callback URL `{APP_URL}/api/auth/github/callback`. Put the client id/secret in `.env`.
3. **Expose localhost** so GitHub can deliver webhooks: `ngrok http 3000`, then set `APP_URL` to the ngrok URL (and update the OAuth callback URL).
4. **Gemini** — API key from Google AI Studio → `GEMINI_API_KEY`.
5. **Pinecone** — create an index with **dimension 768** and **cosine** metric; set `PINECONE_API_KEY` and `PINECONE_INDEX`.
6. **Run** (two terminals):
   ```bash
   npm run dev
   npm run inngest      # local Inngest dev server at http://localhost:8288
   ```
7. Sign in, connect a repository, wait for it to show *Indexed*, then open a pull request.

## Possible next steps
Inline line-level comments, per-repo review settings, free/paid usage limits, tests for `chunk.ts` and webhook verification.
