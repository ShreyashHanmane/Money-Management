import { describe, expect, it } from 'vitest';
import baseCss from '../src/ui/styles/base.css?raw';
import componentsCss from '../src/ui/styles/components.css?raw';
import entryCss from '../src/ui/styles/entry.css?raw';
import homeCss from '../src/ui/styles/home.css?raw';
import tokensCss from '../src/ui/styles/tokens.css?raw';
import iconComponentSource from '../src/ui/components/Icon.tsx?raw';
import { ICON_NAMES } from '../src/ui/components/iconPaths';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function readTokens(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const match of tokensCss.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/gi)) {
    map[match[1]] = match[2].trim();
  }
  return map;
}

describe('design tokens and icons', () => {
  const tokens = readTokens();

  it('defines all required semantic colour, spacing, type and radius tokens', () => {
    const required = [
      '--color-bg',
      '--color-surface',
      '--color-surface-pressed',
      '--color-text',
      '--color-text-soft',
      '--color-divider',
      '--color-border',
      '--color-brand',
      '--color-brand-pressed',
      '--color-brand-accent',
      '--color-focus',
      '--color-focus-on-brand',
      '--color-in',
      '--color-success',
      '--color-in-pressed',
      '--color-out',
      '--color-error',
      '--color-out-pressed',
      '--color-warning-bg',
      '--color-warning-text',
      '--color-disabled-bg',
      '--color-disabled-text',
      '--color-topbar-pressed',
      '--color-backdrop',
      '--font-sans',
      '--text-amount',
      '--text-title',
      '--text-body',
      '--text-small',
      '--space-1',
      '--space-2',
      '--space-3',
      '--space-4',
      '--space-5',
      '--space-6',
      '--radius-sm',
      '--radius-md',
      '--shadow-none',
      '--shadow-card',
      '--shadow-sheet',
      '--shadow-overlay',
      '--tap-min',
    ];

    for (const token of required) {
      expect(tokens[token], `Missing token ${token}`).toBeTruthy();
    }
    expect(tokens['--font-sans']).toContain('Mukta');
  });

  it('meets WCAG AA contrast ratios for text, focus, status, pressed, disabled and UI boundaries', () => {
    expect(contrastRatio(tokens['--color-text'], tokens['--color-bg'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-text'], tokens['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-text-soft'], tokens['--color-bg'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-text-soft'], tokens['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-on-brand'], tokens['--color-brand'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-on-brand'], tokens['--color-brand-pressed'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-brand-accent'], tokens['--color-brand'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-focus'], tokens['--color-bg'])).toBeGreaterThanOrEqual(3.0);
    expect(contrastRatio(tokens['--color-focus-on-brand'], tokens['--color-brand'])).toBeGreaterThanOrEqual(3.0);
    expect(contrastRatio(tokens['--color-warning-text'], tokens['--color-warning-bg'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-on-in'], tokens['--color-in'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-on-in'], tokens['--color-in-pressed'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-in'], tokens['--color-bg'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-in'], tokens['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-on-out'], tokens['--color-out'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-on-out'], tokens['--color-out-pressed'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-out'], tokens['--color-bg'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-out'], tokens['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-error'], tokens['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-error'], tokens['--color-bg'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--color-border'], tokens['--color-bg'])).toBeGreaterThanOrEqual(3.0);
    expect(contrastRatio(tokens['--color-border'], tokens['--color-surface'])).toBeGreaterThanOrEqual(3.0);
    expect(contrastRatio(tokens['--color-disabled-text'], tokens['--color-disabled-bg'])).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps component stylesheets free of hard-coded colours and decorative gradients', () => {
    const stylesheets = [baseCss, componentsCss, entryCss, homeCss];
    for (const css of stylesheets) {
      expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(css).not.toMatch(/rgba?\(|hsla?\(/i);
      expect(css).not.toMatch(/gradient\(/i);
    }
  });

  it('uses a consistent 4/8/12/16/24/32 spacing scale and 48px+ touch target floor', () => {
    expect(tokens['--space-1']).toBe('0.25rem');
    expect(tokens['--space-2']).toBe('0.5rem');
    expect(tokens['--space-3']).toBe('0.75rem');
    expect(tokens['--space-4']).toBe('1rem');
    expect(tokens['--space-5']).toBe('1.5rem');
    expect(tokens['--space-6']).toBe('2rem');
    expect(parseFloat(tokens['--tap-min'])).toBeGreaterThanOrEqual(48);
    expect(homeCss).not.toMatch(/padding-block:[^;]*\b96px\b/);
    expect(homeCss).not.toMatch(/padding-bottom:\s*2px/);
    expect(homeCss).toMatch(/\.restore-preview-card\s*\{[^}]*border-radius:\s*0;/);
  });

  it('has a unique, complete set of SVG icons with uniform line-icon attributes', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(16);
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
    expect(iconComponentSource).toContain('viewBox="0 0 24 24"');
    expect(iconComponentSource).toContain('strokeWidth={2}');
    expect(iconComponentSource).toContain('strokeLinecap="round"');
    expect(iconComponentSource).toContain('strokeLinejoin="round"');
    expect(iconComponentSource).toContain('fill="none"');
    expect(iconComponentSource).toContain('aria-hidden="true"');
  });
});
