export type EntryType = 'IN' | 'OUT';
export type PaymentMode = 'CASH' | 'ONLINE';

export interface MoneyEntry {
  type: EntryType;
  mode: PaymentMode;
  amountPaise: number;
}

export interface DatedMoneyEntry extends MoneyEntry {
  dayKey: string;
}

export interface ModeTotals {
  inPaise: number;
  outPaise: number;
  balancePaise: number;
}

export interface MoneyTotals {
  cash: ModeTotals;
  online: ModeTotals;
  total: ModeTotals;
}

export const MIN_ENTRY_PAISE = 1; // ₹0.01
export const MAX_ENTRY_PAISE = 99_999_999_999; // ₹99,99,99,999.99

const MINUS_SIGN = '\u2212';
const PLAIN_RUPEES_RE = /^(?:(\d+)(?:\.(\d{0,2}))?|\.(\d{1,2}))$/;
const INDIAN_GROUPED_RE = /^\d{1,2}(?:,\d{2})*,\d{3}$/;
const MAX_RUPEE_DIGITS = 9;

export function isWholePaise(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

export function isValidEntryPaise(value: unknown): value is number {
  return isWholePaise(value) && value >= MIN_ENTRY_PAISE && value <= MAX_ENTRY_PAISE;
}

function assertWholePaise(value: number): void {
  if (!isWholePaise(value)) {
    throw new RangeError('Money amount must be a safe whole number of paise.');
  }
}

export function addPaise(a: number, b: number): number {
  assertWholePaise(a);
  assertWholePaise(b);
  const sum = a + b;
  if (!Number.isSafeInteger(sum)) {
    throw new RangeError('Money total exceeds safe integer range.');
  }
  return sum;
}

export function subtractPaise(a: number, b: number): number {
  assertWholePaise(a);
  assertWholePaise(b);
  const diff = a - b;
  if (!Number.isSafeInteger(diff)) {
    throw new RangeError('Money total exceeds safe integer range.');
  }
  return diff;
}

export function parseRupeesToPaise(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const dotIndex = trimmed.indexOf('.');
  let intPart = dotIndex === -1 ? trimmed : trimmed.slice(0, dotIndex);
  const fracPart = dotIndex === -1 ? '' : trimmed.slice(dotIndex + 1);

  if (intPart.includes(',')) {
    if (!INDIAN_GROUPED_RE.test(intPart)) {
      return null;
    }
    intPart = intPart.replaceAll(',', '');
  }

  const normalized = dotIndex === -1 ? intPart : `${intPart}.${fracPart}`;
  const match = PLAIN_RUPEES_RE.exec(normalized);
  if (!match) {
    return null;
  }

  const rawRupees = match[1] ?? '0';
  const rawPaise = match[2] ?? match[3] ?? '';
  const strippedRupees = rawRupees.replace(/^0+/, '') || '0';

  if (strippedRupees.length > MAX_RUPEE_DIGITS) {
    return null;
  }

  const rupees = Number(strippedRupees);
  const paise = Number(rawPaise.padEnd(2, '0'));
  const totalPaise = rupees * 100 + paise;

  if (!Number.isSafeInteger(totalPaise) || totalPaise > MAX_ENTRY_PAISE) {
    return null;
  }

  return totalPaise;
}

function formatIndianDigits(digits: string): string {
  if (digits.length <= 3) {
    return digits;
  }

  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${lastThree}`;
}

export function formatPaise(
  amountPaise: number,
  options: { showPlus?: boolean } = {},
): string {
  assertWholePaise(amountPaise);

  const absPaise = BigInt(amountPaise) < 0n ? -BigInt(amountPaise) : BigInt(amountPaise);
  const rupees = absPaise / 100n;
  const paise = absPaise % 100n;

  const rupeesText = formatIndianDigits(rupees.toString());
  const paiseText = paise === 0n ? '' : `.${paise.toString().padStart(2, '0')}`;

  let sign = '';
  if (amountPaise < 0) {
    sign = MINUS_SIGN;
  } else if (options.showPlus && amountPaise > 0) {
    sign = '+';
  }

  return `${sign}₹${rupeesText}${paiseText}`;
}

export function calculateTotals(entries: readonly MoneyEntry[]): MoneyTotals {
  let cashIn = 0;
  let cashOut = 0;
  let onlineIn = 0;
  let onlineOut = 0;

  for (const entry of entries) {
    assertWholePaise(entry.amountPaise);

    if (entry.mode === 'CASH') {
      if (entry.type === 'IN') {
        cashIn = addPaise(cashIn, entry.amountPaise);
      } else {
        cashOut = addPaise(cashOut, entry.amountPaise);
      }
    } else if (entry.type === 'IN') {
      onlineIn = addPaise(onlineIn, entry.amountPaise);
    } else {
      onlineOut = addPaise(onlineOut, entry.amountPaise);
    }
  }

  const cashBalance = subtractPaise(cashIn, cashOut);
  const onlineBalance = subtractPaise(onlineIn, onlineOut);
  const totalIn = addPaise(cashIn, onlineIn);
  const totalOut = addPaise(cashOut, onlineOut);
  const totalBalance = addPaise(cashBalance, onlineBalance);

  return {
    cash: { inPaise: cashIn, outPaise: cashOut, balancePaise: cashBalance },
    online: { inPaise: onlineIn, outPaise: onlineOut, balancePaise: onlineBalance },
    total: { inPaise: totalIn, outPaise: totalOut, balancePaise: totalBalance },
  };
}

export function calculateDayTotals(
  entries: readonly DatedMoneyEntry[],
  dayKey: string,
): MoneyTotals {
  return calculateTotals(entries.filter((entry) => entry.dayKey === dayKey));
}
