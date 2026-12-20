import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { YieldProjectionTab } from '@/components/pages/winepedia/YieldProjectionTab';

// jsdom has no layout for the unrelated Recharts plots above the heatmap.
vi.mock('recharts', async importOriginal => ({
  ...await importOriginal<typeof import('recharts')>(),
  ResponsiveContainer: () => null,
}));

afterEach(() => vi.unstubAllGlobals());

it('keeps the selected yield and precise coordinates visible on wide touch screens', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('innerWidth', 1024);
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('any-pointer: coarse'),
    addEventListener() {},
    removeEventListener() {},
  }));
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(YieldProjectionTab)));
    const heatmap = container.querySelector('[aria-label="Yield heatmap"]')!;
    const cell = heatmap.querySelector<HTMLButtonElement>('button:last-child')!;
    await act(async () => cell.click());
    const status = container.querySelector('[role="status"]')!;
    expect(status.textContent).toContain('200 years');
    expect(status.textContent).toContain('kg');
    expect(status.closest('.sr-only, .md\\:sr-only, .lg\\:sr-only')).toBeNull();
    const selectors = Array.from(container.querySelectorAll('label'))
      .filter(label => label.textContent?.startsWith('Heatmap'))
      .map(label => label.querySelector('select')!);
    expect(selectors.map(select => select.selectedIndex)).toEqual([20, 20]);
    await act(async () => {
      selectors[0].selectedIndex = 0;
      selectors[0].dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(heatmap.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label'))
      .toContain(`Ripeness ${selectors[0].selectedOptions[0].textContent}, age 200 years`);
  } finally {
    await act(async () => root.unmount());
  }
});
