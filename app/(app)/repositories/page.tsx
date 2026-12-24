import { AutoRefresh } from "@/components/auto-refresh";
import { RepoAction } from "@/components/repo-action";
import { StatusBadge } from "@/components/status-badge";
import { db } from "@/lib/db";
import { github } from "@/lib/github";
import { requireUser } from "@/lib/session";

export default async function Repositories({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;

  const [connected, { data }] = await Promise.all([
    db.repository.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    github(user.accessToken).repos.listForAuthenticatedUser({ sort: "pushed", per_page: 100, affiliation: "owner,collaborator" }),
  ]);
  const byGithubId = new Map(connected.map((r) => [r.githubId, r]));
  const available = data
    .filter((r) => r.permissions?.admin && r.full_name.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 40);

  return (
    <div className="space-y-6">
      <AutoRefresh active={connected.some((r) => r.indexStatus === "PENDING" || r.indexStatus === "INDEXING")} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Repositories</h1>
          <p className="text-stone-600">Connect a repository to review its pull requests. You need admin access to add the webhook.</p>
        </div>
        <form className="flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search repositories"
            className="w-56 rounded border border-stone-300 bg-white px-3 py-1.5 text-sm"
          />
          <button className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-100">Search</button>
        </form>
      </div>

      {available.length === 0 ? (
        <p className="rounded-lg border border-dashed border-stone-300 p-6 text-stone-600">
          No repositories match{q ? ` “${q}”` : ""}.
        </p>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {available.map((r) => {
            const c = byGithubId.get(r.id);
            return (
              <li key={r.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.full_name}</p>
                  <p className="flex items-center gap-2 text-sm text-stone-500">
                    {r.language ?? "No language"}
                    {c && <StatusBadge status={c.indexStatus} />}
                    {c?.indexStatus === "INDEXING" && <span>{c.filesIndexed} files</span>}
                  </p>
                </div>
                <RepoAction owner={r.owner.login} name={r.name} connectedId={c?.id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
