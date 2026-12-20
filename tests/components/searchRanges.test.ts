import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LandSearchOptionsModal } from '@/lib/features/activities/ui/modals/LandSearchOptionsModal';
import { LenderSearchOptionsModal } from '@/lib/features/loanLender/ui/LenderSearchOptionsModal';

const startLandSearch = vi.hoisted(() => vi.fn());
const startLenderSearch = vi.hoisted(() => vi.fn());

vi.mock('@/components/ui', async () => ({
  ...await import('@/components/ui/shadCN/button'),
  ...await import('@/components/ui/shadCN/dialog'),
  ...await import('@/components/ui/components/SearchRange'),
  UnifiedTooltip: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/lib/utils', async () => import('@/lib/utils/utils'));
vi.mock('@/lib/services', () => ({
  getGameState: () => ({}),
  getAllVineyards: async () => [],
  getAccessibleRegions: () => [],
  calculateRegionDistribution: () => ({ probabilities: [], totalSum: 0 }),
  calculateLandSearchCost: () => 0,
}));
vi.mock('@/lib/features/researchUpgrade', () => ({
  researchUpgradeFeature: { unlocks: { getUnlockedItems: async () => [] } },
}));
vi.mock('@/lib/features/activities/services/workcalculators/landSearchWorkCalculator', () => ({
  calculateLandSearchWork: () => ({ totalWork: 0 }),
}));
vi.mock('@/lib/features/activities/services/activitymanagers/landSearchManager', () => ({ startLandSearch }));
vi.mock('@/lib/services/core/gameState', () => ({ getGameState: () => ({}) }));
vi.mock('@/lib/features/loanLender/services/finance/loanQuoteService', () => ({
  loadBorrowerLoanCapacity: async () => ({ maxAllowedLoanAmount: 51_234 }),
  buildLenderSearchQuote: () => ({ totalCost: 0, totalWork: 0 }),
}));
vi.mock('@/lib/features/loanLender/services/activity/activitymanagers/lenderSearchManager', () => ({ startLenderSearch }));
vi.mock('@/lib/features/loanLender/services/activity/activitymanagers/takeLoanManager', () => ({}));

function press(element: HTMLElement, key: string) {
  act(() => {
    element.focus();
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

function thumb(name: string) {
  return document.querySelector<HTMLElement>(`[role="slider"][aria-label="${name}"]`)!;
}

function amount(name: string) {
  return document.querySelector<HTMLInputElement>(`input[type=number][aria-label="${name}"]`)!;
}

async function submit() {
  const search = [...document.querySelectorAll('button')].find(button => button.textContent?.startsWith('Start Search'));
  await act(async () => search!.click());
}

function enter(input: HTMLInputElement, value: string) {
  act(() => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  press(input, 'Enter');
}

describe('Land and lender search controls', () => {
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    root = createRoot(document.createElement('div'));
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('keeps an exact hectare bound when the other logarithmic thumb moves', async () => {
    await act(async () => root.render(createElement(LandSearchOptionsModal, { isOpen: true, onClose: vi.fn() })));
    const min = document.querySelector<HTMLInputElement>('input[type=number]')!;
    enter(min, '0.1234');
    press(thumb('Maximum hectares'), 'ArrowLeft');
    expect(min.valueAsNumber).toBe(0.1234);
    await submit();
    expect(startLandSearch.mock.calls[0][0].hectareRange).toEqual([0.1234, 0.05 * 10 ** 0.999]);
  });

  it('lets a phone user replace numeric filters without resetting partial edits', async () => {
    await act(async () => root.render(createElement(LandSearchOptionsModal, { isOpen: true, onClose: vi.fn() })));
    enter(amount('Number of properties precise value'), '10');
    enter(amount('Minimum grape suitability precise value'), '0.73');
    await submit();
    expect(startLandSearch.mock.calls[0][0]).toMatchObject({ numberOfOptions: 10, minGrapeSuitability: 0.7 });
  });

  it('lets Home and End reach the other thumb without moving it or switching focus', async () => {
    await act(async () => root.render(createElement(LenderSearchOptionsModal, { isOpen: true, onClose: vi.fn() })));
    const max = thumb('Maximum loan duration in years');
    press(max, 'Home');
    expect(max.getAttribute('aria-valuenow')).toBe('1');
    expect(document.activeElement).toBe(max);
    press(max, 'ArrowRight');
    const min = thumb('Minimum loan duration in years');
    press(min, 'End');
    press(min, 'ArrowRight');
    expect(document.activeElement).toBe(min);
    await submit();
    expect(startLenderSearch.mock.calls[0][0].durationRange).toEqual([8, 8]);
  });

  it('preserves and can return to a borrowing cap between regular amount steps', async () => {
    await act(async () => root.render(createElement(LenderSearchOptionsModal, { isOpen: true, onClose: vi.fn() })));
    const max = amount('Maximum loan amount');
    act(() => { max.focus(); max.blur(); });
    expect(max.valueAsNumber).toBe(51_234);
    press(thumb('Maximum loan amount'), 'ArrowLeft');
    expect(max.valueAsNumber).toBe(50_000);
    enter(max, '51234');
    enter(amount('Minimum loan amount'), '13200');
    enter(amount('Maximum loan duration in years'), '10');
    enter(amount('Number of offers precise value'), '3');
    await submit();
    expect(startLenderSearch.mock.calls[0][0]).toMatchObject({
      numberOfOffers: 3,
      loanAmountRange: [15_000, 51_234],
      durationRange: [4, 40],
    });
  });
});
