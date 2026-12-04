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
  /\b(exp|expr|expiry|expires|bb|bbd|best\s*before|use\s*by|ubd)\b/i;

const PRODUCTION_KEYWORD_REGEX =
  /\b(prd|frd|pd|mfg|mfd|packed|pkg)\b/i;

interface CandidateDate {
  isoDate: string;
  confidence: number;
  score: number;
  ambiguous: boolean;
  reason?: string;
}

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

function getContextBias(text: string, startIndex: number, length: number): {
  bias: number;
  hasExpiryKeyword: boolean;
  isProduction: boolean;
} {
  const windowStart = Math.max(0, startIndex - 45);
  const windowEnd = Math.min(text.length, startIndex + length + 20);
  const snippet = text.slice(windowStart, windowEnd);

  const hasExpiryKeyword = EXPIRY_KEYWORD_REGEX.test(snippet);
  const isProduction = PRODUCTION_KEYWORD_REGEX.test(snippet) && !hasExpiryKeyword;

  let bias = 0;
  if (hasExpiryKeyword) bias += 0.35;
  if (isProduction) bias -= 0.5;

  return { bias, hasExpiryKeyword, isProduction };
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

  // Normalize common OCR spacing and punctuation around dates & labels
  const normalized = rawText
    .replace(/\b(\d{1,2})\s*[,./-]\s*(\d{1,2})\s*[,./-]\s*(\d{2,4})\b/g, "$1/$2/$3")
    .replace(/\b(PRD|FRD|PD|MFG|MFD|BBD|BB|EXP|EXPR|UBD)\s*[:;]\s*/gi, "$1 ");

  const candidates: CandidateDate[] = [];

  // 1. Explicit ISO date: YYYY-MM-DD or YYYY/MM/DD
  for (const match of normalized.matchAll(
    /\b(20\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b/g
  )) {
    const isoDate = toIsoDate(Number(match[1]), Number(match[2]), Number(match[3]));
    if (isoDate && match.index !== undefined) {
      const { bias, hasExpiryKeyword } = getContextBias(normalized, match.index, match[0].length);
      const confidence = Math.min(
        0.98,
        Math.max(0.4, 0.85 + (hasExpiryKeyword ? 0.12 : 0) + bias * 0.2)
      );
      candidates.push({
        isoDate,
        confidence,
        score: confidence + bias,
        ambiguous: false,
      });
    }
  }

  // 2. Day + Month Name + Year, e.g. "EXP 12 DEC 26", "12 Dec 2026", "05-JAN-27"
  for (const match of normalized.matchAll(
    /\b(0?[1-9]|[12]\d|3[01])[\s./-]+([A-Za-z]{3,9})[\s./-]+(\d{2,4})\b/g
  )) {
    const month = MONTH_MAP[match[2].toLowerCase()];
    const year = normalizeYear(Number(match[3]));
    const isoDate = month ? toIsoDate(year, month, Number(match[1])) : undefined;
    if (isoDate && match.index !== undefined) {
      const { bias, hasExpiryKeyword } = getContextBias(normalized, match.index, match[0].length);
      const twoDigitPenalty = match[3].length === 2 ? 0.05 : 0;
      const confidence = Math.min(
        0.96,
        Math.max(0.4, 0.84 + (hasExpiryKeyword ? 0.12 : 0) - twoDigitPenalty + bias * 0.2)
      );
      candidates.push({
        isoDate,
        confidence,
        score: confidence + bias,
        ambiguous: false,
      });
    }
  }

  // 3. Month Name + Day + Year, e.g. "DEC 12 2026" or "Dec 12, 26"
  for (const match of normalized.matchAll(
    /\b([A-Za-z]{3,9})\s+(0?[1-9]|[12]\d|3[01]),?\s+(\d{2,4})\b/g
  )) {
    const month = MONTH_MAP[match[1].toLowerCase()];
    const year = normalizeYear(Number(match[3]));
    const isoDate = month ? toIsoDate(year, month, Number(match[2])) : undefined;
    if (isoDate && match.index !== undefined) {
      const { bias, hasExpiryKeyword } = getContextBias(normalized, match.index, match[0].length);
      const confidence = Math.min(
        0.95,
        Math.max(0.4, 0.82 + (hasExpiryKeyword ? 0.12 : 0) + bias * 0.2)
      );
      candidates.push({
        isoDate,
        confidence,
        score: confidence + bias,
        ambiguous: false,
      });
    }
  }

  // 4. Numeric slash/dash/dot dates: DD/MM/YYYY, MM/DD/YY, DD/MM/YY
  for (const match of normalized.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/g)) {
    if (match.index === undefined) continue;
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = normalizeYear(Number(match[3]));
    const twoDigitYearPenalty = match[3].length === 2 ? 0.08 : 0;
    const { bias, hasExpiryKeyword } = getContextBias(normalized, match.index, match[0].length);

    if (first > 12 && second >= 1 && second <= 12) {
      const isoDate = toIsoDate(year, second, first);
      if (isoDate) {
        const confidence = Math.min(
          0.94,
          Math.max(0.4, 0.82 + (hasExpiryKeyword ? 0.12 : 0) - twoDigitYearPenalty + bias * 0.2)
        );
        candidates.push({ isoDate, confidence, score: confidence + bias, ambiguous: false });
      }
    } else if (first >= 1 && first <= 12 && second > 12) {
      const isoDate = toIsoDate(year, first, second);
      if (isoDate) {
        const confidence = Math.min(
          0.92,
          Math.max(0.4, 0.78 + (hasExpiryKeyword ? 0.12 : 0) - twoDigitYearPenalty + bias * 0.2)
        );
        candidates.push({ isoDate, confidence, score: confidence + bias, ambiguous: false });
      }
    } else if (first >= 1 && first <= 12 && second >= 1 && second <= 12) {
      const isoDate = toIsoDate(year, second, first);
      if (isoDate) {
        const confidence = Math.min(
          0.75,
          Math.max(0.35, 0.56 + (hasExpiryKeyword ? 0.12 : 0) - twoDigitYearPenalty + bias * 0.15)
        );
        candidates.push({
          isoDate,
          confidence,
          score: confidence + bias,
          ambiguous: true,
          reason: "Ambiguous day/month order; parsed as DD/MM — please verify",
        });
      }
    }
  }

  // 5. Compact 8-digit DDMMYYYY near a keyword (e.g. "BBD 24062027")
  for (const match of normalized.matchAll(
    /\b(?:BBD|BB|EXP|EXPR|USE\s*BY|UBD|PRD|FRD|PD|MFG|MFD)\s+(\d{2})(\d{2})(\d{4})\b/gi
  )) {
    if (match.index === undefined) continue;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const isoDate = toIsoDate(year, month, day);
    if (isoDate) {
      const { bias, hasExpiryKeyword } = getContextBias(normalized, match.index, match[0].length);
      const confidence = Math.min(
        0.9,
        Math.max(0.45, 0.76 + (hasExpiryKeyword ? 0.12 : 0) + bias * 0.2)
      );
      candidates.push({ isoDate, confidence, score: confidence + bias, ambiguous: false });
    }
  }

  // 6. Month + Year only, e.g. "EXP 12/2026" or "12/2026" (defaults to last day of month)
  for (const match of normalized.matchAll(/\b(0?[1-9]|1[0-2])[/.-](20\d{2})\b/g)) {
    if (match.index === undefined) continue;
    const month = Number(match[1]);
    const year = Number(match[2]);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const isoDate = toIsoDate(year, month, lastDay);
    if (isoDate) {
      const { bias, hasExpiryKeyword } = getContextBias(normalized, match.index, match[0].length);
      const confidence = Math.min(
        0.72,
        Math.max(0.35, 0.54 + (hasExpiryKeyword ? 0.12 : 0) + bias * 0.15)
      );
      candidates.push({
        isoDate,
        confidence,
        score: confidence + bias,
        ambiguous: true,
        reason: "Month/year only; estimated end of month — please verify",
      });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.isoDate.localeCompare(a.isoDate);
    });

    const winner = candidates[0];
    return {
      isoDate: winner.isoDate,
      confidence: Number(winner.confidence.toFixed(2)),
      rawText,
      ambiguous: winner.ambiguous,
      reason: winner.reason,
    };
  }

  return {
    confidence: 0,
    rawText,
    ambiguous: false,
    reason: "Could not recognize a valid date format",
  };
}
