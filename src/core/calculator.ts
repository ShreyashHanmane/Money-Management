import { MAX_ENTRY_PAISE, MIN_ENTRY_PAISE } from './money';

export type CalcOperator = '+' | '-' | '×' | '÷';
export type CalcError = 'DIVIDE_BY_ZERO' | 'TOO_LARGE';

export interface NumberToken {
  kind: 'number';
  raw: string;
  percent: boolean;
}

export interface OperatorToken {
  kind: 'operator';
  value: CalcOperator;
}

export type CalcToken = NumberToken | OperatorToken;

export interface CalculatorState {
  tokens: readonly CalcToken[];
  memoryPaise: number;
  justEvaluated: boolean;
}

export interface CalculatorResult {
  ok: boolean;
  amountPaise: number | null;
  scaled: bigint | null;
  canSave: boolean;
  error: CalcError | null;
}

const SCALE = 1_000_000n; // 6 hidden decimal places
const PAISA_STEP = 10_000n; // SCALE / 100
const HALF_PAISA_STEP = 5_000n;
const MAX_INT_DIGITS = 12;
const MAX_DECIMALS = 2;
const MINUS_SIGN = '\u2212';

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  const negative = (numerator < 0n) !== (denominator < 0n);
  const absNum = absBigInt(numerator);
  const absDen = absBigInt(denominator);
  const magnitude = (absNum * 2n + absDen) / (absDen * 2n);
  return negative ? -magnitude : magnitude;
}

function mulScaled(a: bigint, b: bigint): bigint {
  return divRoundHalfUp(a * b, SCALE);
}

function divScaled(a: bigint, b: bigint): bigint {
  return divRoundHalfUp(a * SCALE, b);
}

function roundScaledToPaise(value: bigint): bigint {
  const negative = value < 0n;
  const absVal = absBigInt(value);
  const magnitude = (absVal + HALF_PAISA_STEP) / PAISA_STEP;
  return negative ? -magnitude : magnitude;
}

function parseRawNumberToScaled(raw: string): bigint {
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const dotIndex = unsigned.indexOf('.');
  const intText = (dotIndex === -1 ? unsigned : unsigned.slice(0, dotIndex)) || '0';
  const fracText = dotIndex === -1 ? '' : unsigned.slice(dotIndex + 1);
  const fracPadded = fracText.slice(0, 6).padEnd(6, '0');

  const scaled = BigInt(intText) * SCALE + BigInt(fracPadded);
  return negative ? -scaled : scaled;
}

export function paiseToRaw(paise: number): string {
  const negative = paise < 0;
  const abs = absBigInt(BigInt(paise));
  const rupees = abs / 100n;
  const rem = abs % 100n;

  let body: string;
  if (rem === 0n) {
    body = rupees.toString();
  } else {
    const frac = rem.toString().padStart(2, '0').replace(/0$/, '');
    body = `${rupees.toString()}.${frac}`;
  }

  return negative && body !== '0' ? `-${body}` : body;
}

interface Factor {
  value: bigint;
  isPercent: boolean;
  op?: '×' | '÷';
}

interface Term {
  joinOp: '+' | '-';
  factors: Factor[];
}

function groupIntoTerms(tokens: readonly CalcToken[]): Term[] {
  const terms: Term[] = [];
  let currentJoin: '+' | '-' = '+';
  let currentFactors: Factor[] = [];
  let pendingMulOp: '×' | '÷' | undefined;

  for (const token of tokens) {
    if (token.kind === 'number') {
      currentFactors.push({
        value: parseRawNumberToScaled(token.raw),
        isPercent: token.percent,
        op: pendingMulOp,
      });
      pendingMulOp = undefined;
      continue;
    }

    if (token.value === '+' || token.value === '-') {
      if (currentFactors.length > 0) {
        terms.push({ joinOp: currentJoin, factors: currentFactors });
        currentFactors = [];
      }
      currentJoin = token.value;
      pendingMulOp = undefined;
    } else {
      pendingMulOp = token.value;
    }
  }

  if (currentFactors.length > 0) {
    terms.push({ joinOp: currentJoin, factors: currentFactors });
  }

  return terms;
}

function failResult(error: CalcError, scaled: bigint | null = null): CalculatorResult {
  return { ok: false, amountPaise: null, scaled, canSave: false, error };
}

export function evaluateTokens(tokens: readonly CalcToken[]): CalculatorResult {
  const trimmed =
    tokens.length > 0 && tokens[tokens.length - 1].kind === 'operator'
      ? tokens.slice(0, -1)
      : tokens;

  if (trimmed.length === 0) {
    return { ok: true, amountPaise: 0, scaled: 0n, canSave: false, error: null };
  }

  const terms = groupIntoTerms(trimmed);
  if (terms.length === 0) {
    return { ok: true, amountPaise: 0, scaled: 0n, canSave: false, error: null };
  }

  let total = 0n;

  for (let i = 0; i < terms.length; i += 1) {
    const term = terms[i];
    const isStandalonePercent = term.factors.length === 1 && term.factors[0].isPercent;

    if (i > 0 && isStandalonePercent) {
      const percentValue = term.factors[0].value;
      const delta = divRoundHalfUp(total * percentValue, 100n * SCALE);
      total = term.joinOp === '+' ? total + delta : total - delta;
      continue;
    }

    let termValue = 0n;
    for (let j = 0; j < term.factors.length; j += 1) {
      const factor = term.factors[j];
      const numeric = factor.isPercent
        ? divScaled(factor.value, 100n * SCALE)
        : factor.value;

      if (j === 0) {
        termValue = numeric;
      } else if (factor.op === '×') {
        termValue = mulScaled(termValue, numeric);
      } else {
        if (numeric === 0n) {
          return failResult('DIVIDE_BY_ZERO');
        }
        termValue = divScaled(termValue, numeric);
      }
    }

    total = i === 0 ? termValue : term.joinOp === '+' ? total + termValue : total - termValue;
  }

  const roundedPaise = roundScaledToPaise(total);
  const maxPaise = BigInt(MAX_ENTRY_PAISE);
  if (roundedPaise > maxPaise || roundedPaise < -maxPaise) {
    return failResult('TOO_LARGE', total);
  }

  const amountPaise = Number(roundedPaise);
  const canSave = amountPaise >= MIN_ENTRY_PAISE && amountPaise <= MAX_ENTRY_PAISE;
  return { ok: true, amountPaise, scaled: total, canSave, error: null };
}

function normalizeExpressionText(input: string): string {
  return input
    .replaceAll('\u2212', '-')
    .replaceAll('*', '×')
    .replaceAll('/', '÷')
    .replaceAll(',', '')
    .trim();
}

export function tokenizeExpression(expression: string): CalcToken[] {
  const text = normalizeExpressionText(expression);
  const tokens: CalcToken[] = [];
  let index = 0;

  while (index < text.length) {
    const ch = text[index];
    if (/\s/.test(ch)) {
      index += 1;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '×' || ch === '÷') {
      if (tokens.length > 0 && tokens[tokens.length - 1].kind === 'operator') {
        tokens[tokens.length - 1] = { kind: 'operator', value: ch };
      } else if (tokens.length > 0) {
        tokens.push({ kind: 'operator', value: ch });
      }
      index += 1;
      continue;
    }

    if (ch === '%') {
      const last = tokens[tokens.length - 1];
      if (last && last.kind === 'number' && !last.percent) {
        tokens[tokens.length - 1] = { ...last, percent: true };
      }
      index += 1;
      continue;
    }

    if (/\d/.test(ch) || ch === '.') {
      let raw = '';
      let hasDot = false;
      while (index < text.length) {
        const next = text[index];
        if (/\d/.test(next)) {
          raw += next;
          index += 1;
        } else if (next === '.' && !hasDot) {
          hasDot = true;
          raw += next;
          index += 1;
        } else {
          break;
        }
      }
      tokens.push({ kind: 'number', raw, percent: false });
      continue;
    }

    index += 1;
  }

  return tokens;
}

export function evaluateExpression(expression: string): CalculatorResult {
  return evaluateTokens(tokenizeExpression(expression));
}

export function createCalculatorState(
  initialPaise?: number,
  memoryPaise = 0,
): CalculatorState {
  if (initialPaise !== undefined && initialPaise > 0) {
    return {
      tokens: [{ kind: 'number', raw: paiseToRaw(initialPaise), percent: false }],
      memoryPaise,
      justEvaluated: true,
    };
  }
  return { tokens: [], memoryPaise, justEvaluated: false };
}

function appendDigits(raw: string, digits: string): string {
  const dotIndex = raw.indexOf('.');
  if (dotIndex !== -1) {
    const decimals = raw.slice(dotIndex + 1);
    const room = MAX_DECIMALS - decimals.length;
    if (room <= 0) {
      return raw;
    }
    return raw + digits.slice(0, room);
  }

  if (raw === '0') {
    const stripped = digits.replace(/^0+/, '');
    return stripped || '0';
  }

  const room = MAX_INT_DIGITS - raw.length;
  if (room <= 0) {
    return raw;
  }
  return raw + digits.slice(0, room);
}

export function pressDigit(
  state: CalculatorState,
  digit: '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00',
): CalculatorState {
  const initialRaw = digit === '00' ? '0' : digit;

  if (state.justEvaluated || state.tokens.length === 0) {
    return {
      ...state,
      tokens: [{ kind: 'number', raw: initialRaw, percent: false }],
      justEvaluated: false,
    };
  }

  const last = state.tokens[state.tokens.length - 1];
  if (last.kind === 'operator') {
    return {
      ...state,
      tokens: [...state.tokens, { kind: 'number', raw: initialRaw, percent: false }],
      justEvaluated: false,
    };
  }

  if (last.percent) {
    return state;
  }

  const nextRaw = appendDigits(last.raw, digit);
  if (nextRaw === last.raw) {
    return state;
  }

  return {
    ...state,
    tokens: [...state.tokens.slice(0, -1), { ...last, raw: nextRaw }],
    justEvaluated: false,
  };
}

export function pressDecimal(state: CalculatorState): CalculatorState {
  if (state.justEvaluated || state.tokens.length === 0) {
    return {
      ...state,
      tokens: [{ kind: 'number', raw: '0.', percent: false }],
      justEvaluated: false,
    };
  }

  const last = state.tokens[state.tokens.length - 1];
  if (last.kind === 'operator') {
    return {
      ...state,
      tokens: [...state.tokens, { kind: 'number', raw: '0.', percent: false }],
      justEvaluated: false,
    };
  }

  if (last.percent || last.raw.includes('.')) {
    return state;
  }

  return {
    ...state,
    tokens: [...state.tokens.slice(0, -1), { ...last, raw: `${last.raw}.` }],
    justEvaluated: false,
  };
}

export function pressOperator(
  state: CalculatorState,
  operator: CalcOperator,
): CalculatorState {
  if (state.tokens.length === 0) {
    return state;
  }

  const last = state.tokens[state.tokens.length - 1];
  if (last.kind === 'operator') {
    return {
      ...state,
      tokens: [...state.tokens.slice(0, -1), { kind: 'operator', value: operator }],
      justEvaluated: false,
    };
  }

  return {
    ...state,
    tokens: [...state.tokens, { kind: 'operator', value: operator }],
    justEvaluated: false,
  };
}

export function pressPercent(state: CalculatorState): CalculatorState {
  const last = state.tokens[state.tokens.length - 1];
  if (!last || last.kind !== 'number' || last.percent) {
    return state;
  }

  return {
    ...state,
    tokens: [...state.tokens.slice(0, -1), { ...last, percent: true }],
    justEvaluated: false,
  };
}

export function pressBackspace(state: CalculatorState): CalculatorState {
  if (state.tokens.length === 0) {
    return state;
  }

  const last = state.tokens[state.tokens.length - 1];
  if (last.kind === 'operator') {
    return {
      ...state,
      tokens: state.tokens.slice(0, -1),
      justEvaluated: false,
    };
  }

  if (last.percent) {
    return {
      ...state,
      tokens: [...state.tokens.slice(0, -1), { ...last, percent: false }],
      justEvaluated: false,
    };
  }

  const shortened = last.raw.slice(0, -1);
  if (!shortened || shortened === '-') {
    return {
      ...state,
      tokens: state.tokens.slice(0, -1),
      justEvaluated: false,
    };
  }

  return {
    ...state,
    tokens: [...state.tokens.slice(0, -1), { ...last, raw: shortened }],
    justEvaluated: false,
  };
}

export function pressClear(state: CalculatorState): CalculatorState {
  return { ...state, tokens: [], justEvaluated: false };
}

export function pressEquals(state: CalculatorState): CalculatorState {
  if (state.tokens.length === 0) {
    return state;
  }

  const result = evaluateTokens(state.tokens);
  if (!result.ok || result.amountPaise === null) {
    return state;
  }

  return {
    ...state,
    tokens: [{ kind: 'number', raw: paiseToRaw(result.amountPaise), percent: false }],
    justEvaluated: true,
  };
}

export function pressMemoryAdd(state: CalculatorState): CalculatorState {
  if (state.tokens.length === 0) {
    return state;
  }
  const result = evaluateTokens(state.tokens);
  if (!result.ok || result.amountPaise === null) {
    return state;
  }
  const nextMemory = state.memoryPaise + result.amountPaise;
  if (!Number.isSafeInteger(nextMemory)) {
    return state;
  }
  return { ...state, memoryPaise: nextMemory };
}

export function pressMemorySubtract(state: CalculatorState): CalculatorState {
  if (state.tokens.length === 0) {
    return state;
  }
  const result = evaluateTokens(state.tokens);
  if (!result.ok || result.amountPaise === null) {
    return state;
  }
  const nextMemory = state.memoryPaise - result.amountPaise;
  if (!Number.isSafeInteger(nextMemory)) {
    return state;
  }
  return { ...state, memoryPaise: nextMemory };
}

export function pressMemoryRecall(state: CalculatorState): CalculatorState {
  return {
    ...state,
    tokens: [{ kind: 'number', raw: paiseToRaw(state.memoryPaise), percent: false }],
    justEvaluated: true,
  };
}

export function pressMemoryClear(state: CalculatorState): CalculatorState {
  return { ...state, memoryPaise: 0 };
}

export function formatExpression(tokens: readonly CalcToken[]): string {
  return tokens
    .map((token) => {
      if (token.kind === 'operator') {
        return token.value === '-' ? MINUS_SIGN : token.value;
      }
      const num = token.raw.replace('-', MINUS_SIGN);
      return token.percent ? `${num}%` : num;
    })
    .join(' ');
}
