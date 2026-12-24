"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { owner: string; name: string; connectedId?: string };

export function RepoAction({ owner, name, connectedId }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    const res = connectedId
      ? await fetch(`/api/repos/${connectedId}`, { method: "DELETE" })
      : await fetch("/api/repos", { method: "POST", body: JSON.stringify({ owner, name }) });
    if (!res.ok) setError((await res.json()).error ?? "Something went wrong");
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="text-right">
      <button
        onClick={run}
        disabled={busy}
        className={
          connectedId
            ? "rounded border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100 disabled:opacity-50"
            : "rounded bg-indigo-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
        }
      >
        {busy ? "Working…" : connectedId ? "Disconnect" : "Connect"}
      </button>
      {error && <p className="mt-1 max-w-56 text-xs text-red-700">{error}</p>}
    </div>
  );
}
