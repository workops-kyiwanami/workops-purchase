import { orderStatusLabels } from "~/lib/format";

const styles: Record<string, string> = {
  DRAFT: "bg-stone-100 text-stone-700 ring-stone-300",
  ORDERED: "bg-sky-50 text-sky-800 ring-sky-300",
  COMPLETED: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  CANCELLED: "bg-red-50 text-red-800 ring-red-300",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[status] ?? styles.DRAFT}`}>
      {orderStatusLabels[status] ?? status}
    </span>
  );
}
