import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";

const diff = [
  { t: " ", c: "export async function getInvoice(id: string) {" },
  { t: "-", c: "  const invoice = await db.invoice.findUnique({ where: { id } });" },
  { t: "+", c: "  const invoice = await db.invoice.findFirst({ where: { id } });" },
  { t: "+", c: "  return { ...invoice, total: invoice.items.reduce(sum, 0) };" },
  { t: " ", c: "}" },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getUser()) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-2">
      <section>
        <p className="mb-6 text-lg font-semibold tracking-tight">CodeHorse</p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Every pull request gets a reviewer who has read your whole codebase.
        </h1>
        <p className="mt-5 max-w-md text-lg text-stone-600">
          Connect a repository. CodeHorse indexes it, and reviews each new pull request against the code
          that is already there, then posts the review as a comment.
        </p>
        <a
          href="/api/auth/github"
          className="mt-8 inline-block rounded bg-stone-900 px-5 py-3 font-medium text-white hover:bg-stone-700"
        >
          Sign in with GitHub
        </a>
        {error && <p className="mt-3 text-sm text-red-700">Sign in failed. Please try again.</p>}
      </section>

      <section aria-label="Example review" className="overflow-hidden rounded-lg border border-stone-300 bg-white shadow-sm">
        <div className="border-b border-stone-200 px-4 py-2 font-mono text-xs text-stone-500">
          src/billing/invoice.ts
        </div>
        <pre className="overflow-x-auto py-2 font-mono text-[13px] leading-6">
          {diff.map((l, i) => (
            <div
              key={i}
              className={`px-4 ${l.t === "+" ? "bg-emerald-50 text-emerald-900" : l.t === "-" ? "bg-red-50 text-red-900" : "text-stone-600"}`}
            >
              {l.t} {l.c}
            </div>
          ))}
        </pre>
        <div className="border-t border-stone-200 bg-indigo-50 px-4 py-3 text-sm leading-6">
          <p className="font-medium text-indigo-950">CodeHorse · medium</p>
          <p className="text-stone-700">
            <code className="font-mono text-xs">findFirst</code> can return <code className="font-mono text-xs">null</code>,
            so the next line throws. <code className="font-mono text-xs">getOrder</code> in{" "}
            <code className="font-mono text-xs">orders/queries.ts</code> handles this with a 404 — worth doing the same here.
          </p>
        </div>
      </section>
    </main>
  );
}
