import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const review = await db.review.findFirst({
    where: { id, repository: { userId: user.id } },
    include: { repository: true },
  });
  if (!review) notFound();

  return (
    <article className="space-y-6">
      <AutoRefresh active={review.status === "PENDING"} />
      <Link href="/reviews" className="text-sm text-indigo-700 hover:underline">All reviews</Link>
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{review.prTitle}</h1>
          <StatusBadge status={review.status} />
        </div>
        <p className="text-stone-600">
          {review.repository.fullName} #{review.prNumber} ·{" "}
          <a href={review.prUrl} className="text-indigo-700 hover:underline" target="_blank">Pull request</a>
          {review.commentUrl && (
            <> · <a href={review.commentUrl} className="text-indigo-700 hover:underline" target="_blank">Posted comment</a></>
          )}
        </p>
      </header>

      {review.status === "PENDING" && <p className="text-stone-600">Review in progress. This page updates automatically.</p>}
      {review.status === "FAILED" && (
        <p className="rounded border border-red-200 bg-red-50 p-4 text-red-900">
          The review failed: {review.error ?? "unknown error"}. Push a new commit to the pull request to try again.
        </p>
      )}
      {review.body && (
        <div className="prose prose-stone max-w-none rounded-lg border border-stone-200 bg-white p-6">
          <ReactMarkdown>{review.body}</ReactMarkdown>
        </div>
      )}
    </article>
  );
}
