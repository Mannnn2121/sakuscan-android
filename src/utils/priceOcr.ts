export interface PriceCandidate {
  value: number;
  rawText: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface OcrPriceResult {
  candidates: PriceCandidate[];
  bestPrice: number | null;
  rawLines: string[];
}

const MIN_PRICE = 100;
const MAX_PRICE = 50_000_000;

const CONFIDENCE_RANK: Record<PriceCandidate['confidence'], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

function sanitizePriceDigits(raw: string, fixLetters: boolean): number | null {
  let cleaned = raw;
  if (fixLetters) {
    cleaned = cleaned.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1');
  }
  // Remove trailing Indonesian decimal/dash markers such as ,- ,-00 .00 ,00
  cleaned = cleaned.replace(/[.,]\s*(?:-|00|—)(?:\s*00)?\s*$/, '');
  const digits = cleaned.replace(/\D+/g, '');
  if (!digits) return null;
  // Reject barcode-length digit strings (>= 8 digits) or absurd values
  if (digits.length >= 9) return null;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_PRICE || parsed > MAX_PRICE) return null;
  return parsed;
}

function isUnitOrPercentNeighbor(line: string, start: number, end: number): boolean {
  const before = line.slice(Math.max(0, start - 6), start);
  const after = line.slice(end, Math.min(line.length, end + 8));

  // Percentages
  if (/^\s*%/.test(after)) return true;

  // Weight, volume, pack count, etc.
  if (/^\s*(?:ml|mL|ML|gr|g|kg|KG|lt|l|L|cc|pcs|pc|sachet|pack|bks|btl|kaleng|cm|mm|m)\b/i.test(after)) {
    return true;
  }

  // Date patterns like 16-31, 12/2026, 2026/12, 12.2026
  if (/[-/]\s*$/.test(before) && /^\s*[-/]\s*\d/.test(after)) return true;
  if (/^\s*[-/]\s*(?:0?[1-9]|1[0-2]|20\d{2})\b/.test(after)) return true;
  if (/(?:0?[1-9]|[12]\d|3[01])\s*[-/]\s*$/.test(before)) return true;
  if (/^\s*(?:jan|feb|mar|apr|mei|may|jun|jul|agt|agu|aug|sep|okt|oct|nov|des|dec)\b/i.test(after)) {
    return true;
  }

  // Attached to letters/digits (e.g. inside barcodes or SKU codes)
  if (/[A-Za-z0-9]/.test(line[start - 1] ?? '') && !/[PpRr]/.test(line[start - 1] ?? '')) {
    return true;
  }
  if (/\d/.test(line[end] ?? '')) return true;

  return false;
}

function isLikelyDateOrYear(numStr: string, value: number): boolean {
  if (/^\d{4}$/.test(numStr) && value >= 2020 && value <= 2035) {
    return true;
  }
  return false;
}

function registerCandidate(
  map: Map<number, PriceCandidate>,
  value: number,
  rawText: string,
  confidence: PriceCandidate['confidence']
) {
  const existing = map.get(value);
  if (!existing) {
    map.set(value, { value, rawText: rawText.trim(), confidence });
    return;
  }
  if (CONFIDENCE_RANK[confidence] > CONFIDENCE_RANK[existing.confidence]) {
    map.set(value, { value, rawText: rawText.trim(), confidence });
  }
}

export function extractPricesFromOcrLines(rawLines: string[]): OcrPriceResult {
  const lines = rawLines
    .flatMap((block) => block.split(/\r?\n/))
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const found = new Map<number, PriceCandidate>();

  for (const line of lines) {
    const lineSpans: Array<[number, number]> = [];

    // 1. High confidence: explicit Rp / Rp. / IDR prefix
    // Also tolerate OCR slips like O/o -> 0 or l/I -> 1 right after Rp
    const rpRegex = /\b(?:Rp\.?|RP\.?|IDR)\s*([0-9OoIl|][0-9OoIl|.,\s]{1,14}(?:,-|,\s*00|\.00)?)/gi;
    let match: RegExpExecArray | null;
    while ((match = rpRegex.exec(line)) !== null) {
      const value = sanitizePriceDigits(match[1], true);
      if (value !== null) {
        registerCandidate(found, value, match[0], 'high');
        lineSpans.push([match.index, match.index + match[0].length]);
      }
    }

    const overlapsHigh = (start: number, end: number) =>
      lineSpans.some(([s, e]) => start < e && end > s);

    // 2. Medium confidence: formatted thousands (e.g. 14.900, 125.000, 3,500, 14 900)
    const formattedRegex = /(?<!\d)(\d{1,3}(?:[.,\s]\d{3})+)(?:,-|,\s*00|\.00)?(?!\d)/g;
    while ((match = formattedRegex.exec(line)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (overlapsHigh(start, end)) continue;
      if (isUnitOrPercentNeighbor(line, start, end)) continue;
      const value = sanitizePriceDigits(match[1], false);
      if (value !== null) {
        registerCandidate(found, value, match[0], 'medium');
        lineSpans.push([start, end]);
      }
    }

    // 3. Low confidence: plain 3-6 digit integer (ignoring barcodes, dates, units, years)
    const plainRegex = /(?<!\d)(\d{3,6})(?!\d)/g;
    while ((match = plainRegex.exec(line)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (overlapsHigh(start, end)) continue;
      if (isUnitOrPercentNeighbor(line, start, end)) continue;
      const rawNum = match[1];
      const value = Number.parseInt(rawNum, 10);
      if (!Number.isFinite(value) || value < MIN_PRICE || value > MAX_PRICE) continue;
      if (isLikelyDateOrYear(rawNum, value)) continue;
      // Favor realistic Rupiah shelf numbers (multiples of 50 or >= 1000 ending in 0)
      if (value % 50 !== 0 && !(value >= 1000 && value % 10 === 0)) continue;
      registerCandidate(found, value, match[0], 'low');
    }
  }

  const candidates = Array.from(found.values()).sort(
    (a, b) => CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence]
  );

  return {
    candidates,
    bestPrice: candidates.length > 0 ? candidates[0].value : null,
    rawLines: lines,
  };
}
