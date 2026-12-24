import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function Dashboard() {
  const user = await requireUser();
  const mine = { repository: { userId: user.id } };
  const since = new Date(Date.now() - 13 * 864e5);
  since.setHours(0, 0, 0, 0);

  const [repos, byStatus, recent, lastTwoWeeks, indexing] = await Promise.all([
    db.repository.count({ where: { userId: user.id } }),
    db.review.groupBy({ by: ["status"], where: mine, _count: true }),
    db.review.findMany({ where: mine, orderBy: { createdAt: "desc" }, take: 5, include: { repository: true } }),
    db.review.findMany({ where: { ...mine, createdAt: { gte: since } }, select: { createdAt: true } }),
    db.repository.count({ where: { userId: user.id, indexStatus: { in: ["PENDING", "INDEXING"] } } }),
  ]);

  const count = (s: string) => byStatus.find((b) => b.status === s)?._count ?? 0;
  const total = byStatus.reduce((n, b) => n + b._count, 0);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since.getTime() + i * 864e5);
    return { label: d.toLocaleDateString("en", { day: "numeric", month: "short" }), n: 0, key: d.toDateString() };
  });
  lastTwoWeeks.forEach((r) => {
    const day = days.find((d) => d.key === r.createdAt.toDateString());
    if (day) day.n++;
  });
  const max = Math.max(1, ...days.map((d) => d.n));

  const stats = [
    { label: "Connected repositories", value: repos },
    { label: "Reviews", value: total },
    { label: "Completed", value: count("COMPLETED") },
    { label: "Failed", value: count("FAILED") },
  ];

  return (
    <div className="space-y-8">
      <AutoRefresh active={indexing > 0 || count("PENDING") > 0} />
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-stone-200 bg-stone-200 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white p-4">
            <dd className="text-3xl font-semibold tabular-nums">{s.value}</dd>
            <dt className="text-sm text-stone-500">{s.label}</dt>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="mb-3 font-medium">Reviews in the last 14 days</h2>
        <div className="flex h-32 items-end gap-1.5 rounded-lg border border-stone-200 bg-white p-4">
          {days.map((d) => (
            <div key={d.key} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${d.n}`}>
              <div className="w-full rounded-sm bg-indigo-600" style={{ height: `${(d.n / max) * 100}%`, minHeight: d.n ? 4 : 1, opacity: d.n ? 1 : 0.2 }} />
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-medium">Latest reviews</h2>
          <Link href="/reviews" className="text-sm text-indigo-700 hover:underline">View all</Link>
        </div>
        {recent.length === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-300 p-6 text-stone-600">
            No reviews yet. <Link href="/repositories" className="text-indigo-700 underline">Connect a repository</Link>, then open a pull request.
          </p>
        ) : (
          <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
            {recent.map((r) => (
              <li key={r.id}>
                <Link href={`/reviews/${r.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-stone-50">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.prTitle}</span>
                    <span className="text-sm text-stone-500">{r.repository.fullName} #{r.prNumber}</span>
                  </span>
                  <StatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
