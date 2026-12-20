import { act, createElement as h } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { UnifiedTooltip } from '@/components/ui/shadCN/tooltip';
import { Slider } from '@/components/ui/shadCN/slider';
import { Table, TableHead, TableHeader, TableRow } from '@/components/ui/shadCN/table';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

it('loads lazy details when a keyboard user focuses the desktop trigger', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const load = vi.fn();
  await act(async () => root.render(h(UnifiedTooltip, {
    title: 'Relationship', content: 'Breakdown', onOpen: load, children: h('span', null, '45%'),
  })));
  await act(async () => host.querySelector('span')!.focus());
  expect(load).toHaveBeenCalledOnce();
});

it('opens touch details independently of the adjacent action and its containing row', async () => {
  vi.stubGlobal('innerWidth', 390);
  const activate = vi.fn();
  const load = vi.fn();
  const row = vi.fn();
  await act(async () => root.render(h('div', { onClick: row, onKeyDown: row, onPointerDown: row },
    h(UnifiedTooltip, {
      title: 'Wine', content: 'Price details', onOpen: load,
      children: h('button', { onClick: activate }, 'Select'),
    }))));
  const info = host.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!;
  await act(async () => {
    info.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    info.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    info.click();
  });
  expect(document.querySelector('[role=dialog]')?.textContent).toContain('Price details');
  await act(async () => document.querySelector<HTMLButtonElement>('[role=dialog] button')!.click());
  expect(row).not.toHaveBeenCalled();
  expect(activate).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledOnce();
  await act(async () => host.querySelector('button')!.click());
  expect(activate).toHaveBeenCalledOnce();
  expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('puts the quantity label on the actual slider thumb', async () => {
  await act(async () => root.render(h(Slider, { 'aria-label': 'Quantity in kg', defaultValue: [5] })));
  expect(host.querySelector('[role=slider]')?.getAttribute('aria-label')).toBe('Quantity in kg');
});

it('exposes sorting as a button and announces the current sort direction', async () => {
  const sort = vi.fn();
  await act(async () => root.render(h(Table, null, h(TableHeader, null, h(TableRow, null,
    h(TableHead, { sortable: true, isSorted: true, sortIndicator: '^', onSort: sort }, 'Price'))))));
  host.querySelector<HTMLButtonElement>('th button')!.click();
  expect(sort).toHaveBeenCalledOnce();
  expect(host.querySelector('th')?.getAttribute('aria-sort')).toBe('ascending');
});
