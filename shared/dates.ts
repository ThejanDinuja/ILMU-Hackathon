// Date helpers. Every "today" in the app means today in Malaysia time.
// Vercel servers run in UTC, so never use new Date().toISOString().slice(0, 10)
// for "today": between 00:00 and 08:00 KL time it returns yesterday.
// Owner: Harneil. Used by mocks, server routes and the frontend.

export const APP_TIME_ZONE = "Asia/Kuala_Lumpur";

/** "YYYY-MM-DD" for today in Asia/Kuala_Lumpur. (Section 5.9) */
export function todayKL(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE }).format(new Date());
}

/** Calendar maths on a "YYYY-MM-DD" date. addDays("2026-12-31", 1) -> "2027-01-01" */
export function addDays(isoDate: string, n: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Today (KL) plus n days, as "YYYY-MM-DD". Negative n goes back. (Section 5.9) */
export function daysFromToday(n: number): string {
  return addDays(todayKL(), n);
}

/** The KL calendar date of an ISO datetime, e.g. for outcomeAt or createdAt. */
export function toKLDate(isoDateTime: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE }).format(new Date(isoDateTime));
}

/** ISO datetime (UTC) for a KL wall-clock time on a given date. Used for mock createdAt/outcomeAt. */
export function klDateTime(isoDate: string, time = "12:00"): string {
  return new Date(`${isoDate}T${time}:00+08:00`).toISOString();
}

/** Current instant as an ISO datetime. Use for createdAt and outcomeAt. */
export function nowISO(): string {
  return new Date().toISOString();
}

/**
 * Section 3 "Expired" boundary: expired when expiryDate < today (KL).
 * An item expiring today is still upcoming (usable today).
 * Plain string comparison is safe because both are "YYYY-MM-DD".
 */
export function isExpired(expiryDate: string, today: string = todayKL()): boolean {
  return expiryDate < today;
}

/** True for a real calendar date in "YYYY-MM-DD" form (rejects "2026-02-30"). */
export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value;
}
