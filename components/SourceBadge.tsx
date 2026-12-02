import type { DateSource } from "@/shared/types";

const CONFIG: Record<DateSource, { label: string; style: string }> = {
  label: {
    label: "Verified from label",
    style: "bg-blue-50 text-blue-700 border-blue-200",
  },
  estimated: {
    label: "Estimated",
    style: "bg-amber-50 text-amber-700 border-amber-200",
  },
  manual: {
    label: "Edited",
    style: "bg-neutral-100 text-neutral-700 border-neutral-200",
  },
};

export function SourceBadge({ source }: { source: DateSource }) {
  const { label, style } = CONFIG[source];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style}`}
    >
      {label}
    </span>
  );
}