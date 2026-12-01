export interface ScanResult {
  name?: string;              // from Open Food Facts or user
  brand?: string;
  barcode?: string;
  categoryHint?: string;      // raw category string from Open Food Facts, may be messy
  labelExpiryDate?: string;   // ISO date "YYYY-MM-DD", if OCR found a printed date
  ocrRawText?: string;
  ocrConfidence?: number;     // 0..1
}

export interface ScannerProps {
  onResult: (result: ScanResult) => void;
  onCancel?: () => void;
  initialResult?: ScanResult;
}
