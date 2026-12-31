import { describe, expect, it } from 'vitest';
import {
  addPaise,
  calculateDayTotals,
  calculateTotals,
  formatPaise,
  isValidEntryPaise,
  isWholePaise,
  MAX_ENTRY_PAISE,
  MIN_ENTRY_PAISE,
  parseRupeesToPaise,
  subtractPaise,
  type DatedMoneyEntry,
} from '../src/core/money';

describe('money parsing and exact arithmetic', () => {
  it('adds 0.10 + 0.20 exactly as 0.30 (30 paise)', () => {
    const first = parseRupeesToPaise('0.10');
    const second = parseRupeesToPaise('0.20');
    expect(first).toBe(10);
    expect(second).toBe(20);

    const sum = addPaise(first!, second!);
    expect(sum).toBe(30);
    expect(formatPaise(sum)).toBe('₹0.30');
  });

  it('parses valid rupee strings including Indian commas and edge decimals', () => {
    expect(parseRupeesToPaise('0')).toBe(0);
    expect(parseRupeesToPaise('0.01')).toBe(MIN_ENTRY_PAISE);
    expect(parseRupeesToPaise('10.5')).toBe(1050);
    expect(parseRupeesToPaise('.50')).toBe(50);
    expect(parseRupeesToPaise('500.')).toBe(50000);
    expect(parseRupeesToPaise('1,23,456.50')).toBe(12345650);
    expect(parseRupeesToPaise('99,99,99,999.99')).toBe(MAX_ENTRY_PAISE);
    expect(parseRupeesToPaise(' 0012.05 ')).toBe(1205);
  });

  it('rejects invalid, negative, over-precision, malformed comma and over-limit strings', () => {
    expect(parseRupeesToPaise('')).toBeNull();
    expect(parseRupeesToPaise('.')).toBeNull();
    expect(parseRupeesToPaise('-10')).toBeNull();
    expect(parseRupeesToPaise('10.123')).toBeNull();
    expect(parseRupeesToPaise('1.2.3')).toBeNull();
    expect(parseRupeesToPaise('1e5')).toBeNull();
    expect(parseRupeesToPaise('abc')).toBeNull();
    expect(parseRupeesToPaise('1,50')).toBeNull();
    expect(parseRupeesToPaise('1,2,3')).toBeNull();
    expect(parseRupeesToPaise('1000000000.00')).toBeNull();
    expect(parseRupeesToPaise('99,99,99,999.999')).toBeNull();
  });

  it('validates whole paise and entry bounds', () => {
    expect(isWholePaise(0)).toBe(true);
    expect(isWholePaise(-500)).toBe(true);
    expect(isWholePaise(10.5)).toBe(false);
    expect(isWholePaise(NaN)).toBe(false);
    expect(isWholePaise(Infinity)).toBe(false);

    expect(isValidEntryPaise(MIN_ENTRY_PAISE)).toBe(true);
    expect(isValidEntryPaise(MAX_ENTRY_PAISE)).toBe(true);
    expect(isValidEntryPaise(0)).toBe(false);
    expect(isValidEntryPaise(-100)).toBe(false);
    expect(isValidEntryPaise(MAX_ENTRY_PAISE + 1)).toBe(false);
    expect(isValidEntryPaise(10.5)).toBe(false);

    expect(() => addPaise(10.5, 10)).toThrow(RangeError);
    expect(() => subtractPaise(10, 0.1)).toThrow(RangeError);
  });
});

describe('Indian rupee formatting', () => {
  it('formats paise with Indian commas and hides .00', () => {
    expect(formatPaise(12345650)).toBe('₹1,23,456.50');
    expect(formatPaise(1250000)).toBe('₹12,500');
    expect(formatPaise(99900)).toBe('₹999');
    expect(formatPaise(100000)).toBe('₹1,000');
    expect(formatPaise(50)).toBe('₹0.50');
    expect(formatPaise(5)).toBe('₹0.05');
    expect(formatPaise(0)).toBe('₹0');
    expect(formatPaise(MAX_ENTRY_PAISE)).toBe('₹99,99,99,999.99');
  });

  it('uses true minus sign for negative balances and optional plus sign', () => {
    expect(formatPaise(-30000)).toBe('\u2212₹300');
    expect(formatPaise(-1050)).toBe('\u2212₹10.50');
    expect(formatPaise(50000, { showPlus: true })).toBe('+₹500');
    expect(formatPaise(-50000, { showPlus: true })).toBe('\u2212₹500');
    expect(formatPaise(0, { showPlus: true })).toBe('₹0');
    expect(formatPaise(-0)).toBe('₹0');
  });

  it('throws on non-integer paise', () => {
    expect(() => formatPaise(10.5)).toThrow(RangeError);
    expect(() => formatPaise(NaN)).toThrow(RangeError);
  });
});

describe('totals calculation', () => {
  const sampleEntries: DatedMoneyEntry[] = [
    { type: 'IN', mode: 'CASH', amountPaise: 50000, dayKey: '2026-12-30' },
    { type: 'OUT', mode: 'ONLINE', amountPaise: 20000, dayKey: '2026-12-30' },
    { type: 'IN', mode: 'CASH', amountPaise: 50000, dayKey: '2026-12-31' },
    { type: 'IN', mode: 'ONLINE', amountPaise: 100000, dayKey: '2026-12-31' },
    { type: 'OUT', mode: 'CASH', amountPaise: 30000, dayKey: '2026-12-31' },
  ];

  it('returns zeros for an empty cashbook', () => {
    expect(calculateTotals([])).toEqual({
      cash: { inPaise: 0, outPaise: 0, balancePaise: 0 },
      online: { inPaise: 0, outPaise: 0, balancePaise: 0 },
      total: { inPaise: 0, outPaise: 0, balancePaise: 0 },
    });
  });

  it('keeps Cash and Online separate and allows negative balances', () => {
    expect(calculateTotals(sampleEntries)).toEqual({
      cash: { inPaise: 100000, outPaise: 30000, balancePaise: 70000 },
      online: { inPaise: 100000, outPaise: 20000, balancePaise: 80000 },
      total: { inPaise: 200000, outPaise: 50000, balancePaise: 150000 },
    });

    const negative = calculateTotals([
      { type: 'OUT', mode: 'CASH', amountPaise: 45050 },
      { type: 'IN', mode: 'ONLINE', amountPaise: 10000 },
    ]);
    expect(negative.cash.balancePaise).toBe(-45050);
    expect(negative.online.balancePaise).toBe(10000);
    expect(negative.total.balancePaise).toBe(-35050);
    expect(formatPaise(negative.total.balancePaise)).toBe('\u2212₹350.50');
  });

  it('calculates today totals separately as today In minus today Out', () => {
    expect(calculateDayTotals(sampleEntries, '2026-12-31')).toEqual({
      cash: { inPaise: 50000, outPaise: 30000, balancePaise: 20000 },
      online: { inPaise: 100000, outPaise: 0, balancePaise: 100000 },
      total: { inPaise: 150000, outPaise: 30000, balancePaise: 120000 },
    });
    expect(calculateDayTotals(sampleEntries, '2027-01-01').total.balancePaise).toBe(0);
  });

  it('rejects non-whole paise inside entries', () => {
    expect(() =>
      calculateTotals([{ type: 'IN', mode: 'CASH', amountPaise: 10.5 }]),
    ).toThrow(RangeError);
  });
});
