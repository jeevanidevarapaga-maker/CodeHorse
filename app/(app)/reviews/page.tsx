import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function Reviews() {
  const user = await requireUser();
  const reviews = await db.review.findMany({
    where: { repository: { userId: user.id } },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { repository: true },
  });

  return (
    <div className="space-y-6">
      <AutoRefresh active={reviews.some((r) => r.status === "PENDING")} />
      <h1 className="text-2xl font-semibold tracking-tight">Reviews</h1>
      {reviews.length === 0 ? (
        <p className="rounded-lg border border-dashed border-stone-300 p-6 text-stone-600">
          Reviews appear here when a pull request is opened or updated in a connected repository.
        </p>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {reviews.map((r) => (
            <li key={r.id}>
              <Link href={`/reviews/${r.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-stone-50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.prTitle}</span>
                  <span className="text-sm text-stone-500">
                    {r.repository.fullName} #{r.prNumber} · {r.createdAt.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </span>
                <StatusBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
