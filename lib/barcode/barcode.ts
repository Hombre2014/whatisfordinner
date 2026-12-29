/** Reading a product barcode. Client-safe: no database or network code. */

/** The lengths of EAN-8, UPC-A and EAN-13. */
const LENGTHS = [8, 12, 13];

/** The last digit of a barcode is computed from the others (GS1). */
const hasCheckDigit = (digits: string): boolean => {
  const sum = [...digits]
    .reverse()
    .reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
};

/**
 * A typed or scanned barcode in the one form it is stored in, or `null` when it
 * is not one. Spaces are allowed, and a 12-digit UPC-A gets the leading zero
 * that makes it the same product's EAN-13.
 */
export const normalizeBarcode = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/\s/g, '');
  if (!/^\d+$/.test(digits) || !LENGTHS.includes(digits.length)) return null;
  if (!hasCheckDigit(digits)) return null;
  return digits.length === 12 ? `0${digits}` : digits;
};
