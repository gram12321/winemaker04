import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import * as database from '@/lib/database';
import { LeaderboardsPage } from '@/lib/features/leaderboards/ui/LeaderboardsPage';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('aligns each ranking value with its desktop heading and preserves the same vineyard context on phone', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(database, 'loadHighscores').mockImplementation(async scoreType => [{
    id: 'rank-1', companyId: 'company-1', companyName: 'Estate', scoreType, scoreValue: 220,
    vineyardId: 'vineyard-1', vineyardName: 'Hilltop',
    ...scoreType === 'highest_price' ? { wineVintage: 2020, grapeVariety: 'Merlot' } : {},
    achievedAt: new Date(2026, 1, 1), createdAt: new Date(2026, 1, 1),
  }]);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(LeaderboardsPage, {})));
    for (const board of ['Vineyard Production', 'Highest Price']) {
      const tab = Array.from(container.querySelectorAll('[role="tab"]')).find(el => el.textContent?.includes(board))!;
      await act(async () => { tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
      const table = container.querySelector('table')!;
      const headers = Array.from(table.querySelectorAll('th'), el => el.textContent);
      const values = Array.from(table.querySelectorAll('td'), el => el.textContent);
      expect(values).toHaveLength(headers.length);
      expect(values[headers.indexOf('Vineyard')]).toBe('Hilltop');
      expect(headers.includes('Vintage')).toBe(board === 'Highest Price');
      const content = container.querySelector('[role="tabpanel"][data-state="active"]')!.textContent!;
      expect(content.match(/Hilltop/g)).toHaveLength(2);
      if (board === 'Highest Price') expect(content.match(/2020 Merlot/g)).toHaveLength(2);
    }
  } finally {
    await act(async () => root.unmount());
  }
});
