import type { Tier } from "@/shared/types";
import { todayKL } from "@/shared/dates";

function daysUntil(expiryDate: string): number {
  const [ty, tm, td] = todayKL().split("-").map(Number);
  const [ey, em, ed] = expiryDate.split("-").map(Number);
  return Math.round(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86_400_000
  );
}

export function ExpiryBadge({
  expiryDate,
  tier,
}: {
  expiryDate: string;
  tier: Tier;
}) {
  const diff = daysUntil(expiryDate);
  const prefix = tier === "strict" ? "Use by" : "Likely good until";

  let color = "bg-emerald-50 text-emerald-700 border-emerald-200";
  let statusText = `in ${diff}d`;

  if (diff < 0) {
    color = "bg-red-100 text-red-800 border-red-300";
    statusText =
      diff === -1 ? "Expired yesterday" : `Expired ${Math.abs(diff)}d ago`;
  } else if (diff === 0) {
    color = "bg-red-50 text-red-700 border-red-200";
    statusText = "Today";
  } else if (diff <= 2) {
    color = "bg-orange-50 text-orange-700 border-orange-200";
    statusText = diff === 1 ? "Tomorrow" : `in ${diff}d`;
  } else if (diff <= 5) {
    color = "bg-amber-50 text-amber-700 border-amber-200";
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium ${color}`}
    >
      <span>
        {prefix} {expiryDate}
      </span>
      <span className="opacity-75">({statusText})</span>
    </div>
  );
}