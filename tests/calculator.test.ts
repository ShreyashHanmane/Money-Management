import { describe, expect, it } from 'vitest';
import {
  createCalculatorState,
  evaluateExpression,
  evaluateTokens,
  formatExpression,
  pressBackspace,
  pressClear,
  pressDecimal,
  pressDigit,
  pressEquals,
  pressMemoryAdd,
  pressMemoryClear,
  pressMemoryRecall,
  pressMemorySubtract,
  pressOperator,
  pressPercent,
} from '../src/core/calculator';

describe('calculator precedence, decimals, and Rule.md examples', () => {
  it('follows × and ÷ before + and -', () => {
    expect(evaluateExpression('100 + 50 × 2')).toMatchObject({
      ok: true,
      amountPaise: 20000,
      canSave: true,
      error: null,
    });
    expect(evaluateExpression('100 + 20 ÷ 4 - 5')).toMatchObject({
      ok: true,
      amountPaise: 10000,
      canSave: true,
    });
  });

  it('handles every percent example from Rule.md', () => {
    expect(evaluateExpression('500 - 10%').amountPaise).toBe(45000);
    expect(evaluateExpression('500 + 10%').amountPaise).toBe(55000);
    expect(evaluateExpression('500 × 10%').amountPaise).toBe(5000);
    expect(evaluateExpression('500 ÷ 10%').amountPaise).toBe(500000);
    expect(evaluateExpression('10%').amountPaise).toBe(10);
    expect(evaluateExpression('200 + 300 - 10%').amountPaise).toBe(45000);
    expect(evaluateExpression('100 + 50 × 2%').amountPaise).toBe(10100);
  });

  it('uses BigInt 6-decimal math and rounds half up at the end only', () => {
    expect(evaluateExpression('0.10 + 0.20').amountPaise).toBe(30);
    expect(evaluateExpression('1 ÷ 3 × 3').amountPaise).toBe(100);
    expect(evaluateExpression('1 ÷ 200').amountPaise).toBe(1); // 0.005 rounds up to 0.01
    expect(evaluateExpression('1 ÷ 8').amountPaise).toBe(13); // 0.125 rounds up to 0.13
    expect(evaluateExpression('100 ÷ 3').amountPaise).toBe(3333);
    expect(evaluateExpression('200 ÷ 3').amountPaise).toBe(6667);
  });

  it('ignores trailing operators and reports divide by zero or out-of-range', () => {
    expect(evaluateExpression('250 +').amountPaise).toBe(25000);
    expect(evaluateExpression('250 ×').amountPaise).toBe(25000);

    expect(evaluateExpression('100 ÷ 0')).toMatchObject({
      ok: false,
      amountPaise: null,
      canSave: false,
      error: 'DIVIDE_BY_ZERO',
    });
    expect(evaluateExpression('500 ÷ 0%')).toMatchObject({
      ok: false,
      canSave: false,
      error: 'DIVIDE_BY_ZERO',
    });

    expect(evaluateExpression('999999999.99 + 0.01')).toMatchObject({
      ok: false,
      canSave: false,
      error: 'TOO_LARGE',
    });
  });

  it('disables Save when result is 0 or negative', () => {
    expect(evaluateExpression('')).toMatchObject({
      ok: true,
      amountPaise: 0,
      canSave: false,
    });
    expect(evaluateExpression('100 - 100')).toMatchObject({
      ok: true,
      amountPaise: 0,
      canSave: false,
    });
    expect(evaluateExpression('100 - 150')).toMatchObject({
      ok: true,
      amountPaise: -5000,
      canSave: false,
    });
  });
});

describe('calculator keypad interactions', () => {
  it('allows only one decimal point and up to 2 decimal digits', () => {
    let state = createCalculatorState();
    state = pressDigit(state, '1');
    state = pressDigit(state, '2');
    state = pressDecimal(state);
    state = pressDigit(state, '3');
    state = pressDecimal(state);
    state = pressDigit(state, '4');
    state = pressDigit(state, '5');
    expect(formatExpression(state.tokens)).toBe('12.34');

    let withDoubleZero = createCalculatorState();
    withDoubleZero = pressDigit(withDoubleZero, '5');
    withDoubleZero = pressDecimal(withDoubleZero);
    withDoubleZero = pressDigit(withDoubleZero, '2');
    withDoubleZero = pressDigit(withDoubleZero, '00');
    expect(formatExpression(withDoubleZero.tokens)).toBe('5.20');
  });

  it('replaces the first operator when another is pressed twice', () => {
    let state = createCalculatorState();
    state = pressDigit(state, '2');
    state = pressDigit(state, '00');
    state = pressOperator(state, '+');
    state = pressOperator(state, '×');
    state = pressDigit(state, '3');
    expect(formatExpression(state.tokens)).toBe('200 × 3');
    expect(evaluateTokens(state.tokens).amountPaise).toBe(60000);
  });

  it('supports backspace, percent, clear, and keeping expression on divide by zero', () => {
    let state = createCalculatorState();
    state = pressDigit(state, '5');
    state = pressDigit(state, '00');
    state = pressOperator(state, '-');
    state = pressDigit(state, '1');
    state = pressDigit(state, '0');
    state = pressPercent(state);
    state = pressPercent(state); // duplicate ignored
    expect(formatExpression(state.tokens)).toBe('500 \u2212 10%');

    state = pressEquals(state);
    expect(formatExpression(state.tokens)).toBe('450');

    // Backspace removes digit, clear resets expression only
    state = pressBackspace(state);
    expect(formatExpression(state.tokens)).toBe('45');
    state = pressClear(state);
    expect(state.tokens).toEqual([]);

    // Divide by zero does not wipe expression
    let bad = createCalculatorState();
    bad = pressDigit(bad, '1');
    bad = pressOperator(bad, '÷');
    bad = pressDigit(bad, '0');
    bad = pressEquals(bad);
    expect(formatExpression(bad.tokens)).toBe('1 ÷ 0');
    expect(evaluateTokens(bad.tokens).error).toBe('DIVIDE_BY_ZERO');
  });

  it('supports M+, M-, MR, and long-press MR clear', () => {
    let state = createCalculatorState();
    state = pressDigit(state, '2');
    state = pressDigit(state, '00');
    state = pressMemoryAdd(state);
    expect(state.memoryPaise).toBe(20000);

    state = pressClear(state);
    state = pressDigit(state, '5');
    state = pressDigit(state, '0');
    state = pressMemorySubtract(state);
    expect(state.memoryPaise).toBe(15000);

    state = pressClear(state);
    state = pressMemoryRecall(state);
    expect(formatExpression(state.tokens)).toBe('150');
    expect(evaluateTokens(state.tokens).amountPaise).toBe(15000);

    state = pressMemoryClear(state);
    expect(state.memoryPaise).toBe(0);
    state = pressMemoryRecall(state);
    expect(formatExpression(state.tokens)).toBe('0');
    expect(evaluateTokens(state.tokens).canSave).toBe(false);
  });

  it('loads existing entry amount for Edit and allows continuing or replacing', () => {
    let state = createCalculatorState(25050, 1000);
    expect(formatExpression(state.tokens)).toBe('250.5');
    expect(state.memoryPaise).toBe(1000);

    // Pressing operator continues from existing amount
    const continued = pressDigit(pressOperator(state, '+'), '5');
    expect(evaluateTokens(continued.tokens).amountPaise).toBe(25550);

    // Pressing digit replaces existing amount
    state = pressDigit(state, '9');
    expect(evaluateTokens(state.tokens).amountPaise).toBe(900);
  });
});
