import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ResponsiveComparisonTable } from '@/components/ui/components/ResponsiveComparisonTable';

it('keeps the metric names and values together in both comparison layouts', () => {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(createElement(ResponsiveComparisonTable, {
    label: 'Buyer relationships',
    columns: ['Level', 'Name', 'Yearly decay'],
    rows: [{ id: 'zero', cells: [0, 'New buyer', '15%'] }],
  }));

  const card = container.querySelector('li');
  expect(card?.querySelector('h3')?.textContent).toBe('Level: 0');
  expect(Array.from(card!.querySelectorAll('dt, dd'), element => element.textContent))
    .toEqual(['Name', 'New buyer', 'Yearly decay', '15%']);
  const table = container.querySelector('table[aria-label="Buyer relationships"]');
  expect(Array.from(table!.querySelectorAll('th[scope="col"]'), element => element.textContent))
    .toEqual(['Level', 'Name', 'Yearly decay']);
  expect(Array.from(table!.querySelectorAll('th[scope="row"], td'), element => element.textContent))
    .toEqual(['0', 'New buyer', '15%']);
});
