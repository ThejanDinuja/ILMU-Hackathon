export interface ParsedExpiryDate {
  isoDate?: string;
  confidence: number;
  rawText: string;
  ambiguous?: boolean;
  reason?: string;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const EXPIRY_KEYWORD_REGEX =
  /\b(exp|expr|expiry|expires|bb|bbd|best\s*before|use\s*by|ubd|mfg|mfd|packed)\b/i;

function normalizeYear(twoOrFourDigitYear: number): number {
  if (twoOrFourDigitYear >= 100) {
    return twoOrFourDigitYear;
  }
  return twoOrFourDigitYear >= 70 ? 1900 + twoOrFourDigitYear : 2000 + twoOrFourDigitYear;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function toIsoDate(year: number, month: number, day: number): string | undefined {
  if (!isValidCalendarDate(year, month, day)) return undefined;
  const yyyy = String(year).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function parseExpiryDateText(rawInput: string): ParsedExpiryDate {
  const rawText = rawInput.trim();
  if (!rawText) {
    return {
      confidence: 0,
      rawText: "",
      reason: "No OCR text found",
    };
  }

  const hasKeyword = EXPIRY_KEYWORD_REGEX.test(rawText);
  const keywordBoost = hasKeyword ? 0.12 : 0;

  // 1. Explicit ISO date: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = rawText.match(/\b(20\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const isoDate = toIsoDate(year, month, day);
    if (isoDate) {
      return {
        isoDate,
        confidence: Math.min(0.98, 0.85 + keywordBoost),
        rawText,
        ambiguous: false,
      };
    }
  }

  // 2. Day + Month Name + Year, e.g. "EXP 12 DEC 26", "12 Dec 2026", "05-JAN-27"
  const dmyTextMatch = rawText.match(
    /\b(0?[1-9]|[12]\d|3[01])[\s./-]+([A-Za-z]{3,9})[\s./-]+(\d{2,4})\b/
  );
  if (dmyTextMatch) {
    const day = Number(dmyTextMatch[1]);
    const month = MONTH_MAP[dmyTextMatch[2].toLowerCase()];
    const year = normalizeYear(Number(dmyTextMatch[3]));
    const isoDate = month ? toIsoDate(year, month, day) : undefined;
    if (isoDate) {
      const twoDigitYearPenalty = dmyTextMatch[3].length === 2 ? 0.05 : 0;
      return {
        isoDate,
        confidence: Math.min(0.96, Math.max(0.65, 0.84 + keywordBoost - twoDigitYearPenalty)),
        rawText,
        ambiguous: false,
      };
    }
  }

  // 3. Month Name + Day + Year, e.g. "DEC 12 2026" or "Dec 12, 26"
  const mdyTextMatch = rawText.match(
    /\b([A-Za-z]{3,9})\s+(0?[1-9]|[12]\d|3[01]),?\s+(\d{2,4})\b/
  );
  if (mdyTextMatch) {
    const month = MONTH_MAP[mdyTextMatch[1].toLowerCase()];
    const day = Number(mdyTextMatch[2]);
    const year = normalizeYear(Number(mdyTextMatch[3]));
    const isoDate = month ? toIsoDate(year, month, day) : undefined;
    if (isoDate) {
      return {
        isoDate,
        confidence: Math.min(0.95, Math.max(0.65, 0.82 + keywordBoost)),
        rawText,
        ambiguous: false,
      };
    }
  }

  // 4. Numeric slash/dash/dot dates: DD/MM/YYYY, MM/DD/YY, DD/MM/YY
  const numericMatch = rawText.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/);
  if (numericMatch) {
    const first = Number(numericMatch[1]);
    const second = Number(numericMatch[2]);
    const year = normalizeYear(Number(numericMatch[3]));
    const twoDigitYearPenalty = numericMatch[3].length === 2 ? 0.08 : 0;

    // Unambiguous DD/MM (day > 12, month 1..12)
    if (first > 12 && second >= 1 && second <= 12) {
      const isoDate = toIsoDate(year, second, first);
      if (isoDate) {
        return {
          isoDate,
          confidence: Math.min(0.94, Math.max(0.62, 0.82 + keywordBoost - twoDigitYearPenalty)),
          rawText,
          ambiguous: false,
        };
      }
    }

    // Unambiguous MM/DD (month 1..12, second > 12)
    if (first >= 1 && first <= 12 && second > 12) {
      const isoDate = toIsoDate(year, first, second);
      if (isoDate) {
        return {
          isoDate,
          confidence: Math.min(0.92, Math.max(0.6, 0.78 + keywordBoost - twoDigitYearPenalty)),
          rawText,
          ambiguous: false,
        };
      }
    }

    // Ambiguous (both <= 12, e.g., 03/04/26): default to DD/MM for MY, flag ambiguity & lower confidence
    if (first >= 1 && first <= 12 && second >= 1 && second <= 12) {
      const isoDate = toIsoDate(year, second, first);
      if (isoDate) {
        return {
          isoDate,
          confidence: Math.min(0.75, Math.max(0.45, 0.56 + keywordBoost - twoDigitYearPenalty)),
          rawText,
          ambiguous: true,
          reason: "Ambiguous day/month order; parsed as DD/MM — please verify",
        };
      }
    }
  }

  // 5. Month + Year only, e.g. "EXP 12/2026" or "DEC 2026" (defaults to last day of month)
  const monthYearMatch = rawText.match(/\b(0?[1-9]|1[0-2])[/.-](20\d{2})\b/);
  if (monthYearMatch) {
    const month = Number(monthYearMatch[1]);
    const year = Number(monthYearMatch[2]);
    // Last day of month in UTC
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const isoDate = toIsoDate(year, month, lastDay);
    if (isoDate) {
      return {
        isoDate,
        confidence: Math.min(0.72, Math.max(0.45, 0.54 + keywordBoost)),
        rawText,
        ambiguous: true,
        reason: "Month/year only; estimated end of month — please verify",
      };
    }
  }

  return {
    confidence: 0,
    rawText,
    ambiguous: false,
    reason: "Could not recognize a valid date format",
  };
}
