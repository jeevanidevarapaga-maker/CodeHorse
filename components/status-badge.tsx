const styles = {
  PENDING: "bg-amber-100 text-amber-900",
  INDEXING: "bg-amber-100 text-amber-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  READY: "bg-emerald-100 text-emerald-900",
  FAILED: "bg-red-100 text-red-900",
} as const;

const labels = {
  PENDING: "Pending",
  INDEXING: "Indexing",
  COMPLETED: "Completed",
  READY: "Indexed",
  FAILED: "Failed",
} as const;

export function StatusBadge({ status }: { status: keyof typeof styles }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${styles[status]}`}>{labels[status]}</span>
  );
}
