import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import SellGrapesModal from '@/components/ui/modals/activitymodals/SellGrapesModal';
import type { WineBatch } from '@/lib/types/types';

const sell = vi.hoisted(() => vi.fn(async () => ({ success: true })));
vi.mock('@/components/ui', async () => ({
  ...await import('@/components/ui/shadCN/button'),
  ...await import('@/components/ui/shadCN/dialog'),
  ...await import('@/components/ui/shadCN/slider'),
  ...await import('@/components/ui/shadCN/tooltip'),
}));
vi.mock('@/lib/features/company', () => ({ companyFeature: { records: { get: async () => ({ startingCountry: 'France' }) } } }));
vi.mock('@/lib/features/weather', () => ({ getWeatherIcon: () => '', getWeatherLabel: () => '' }));
vi.mock('@/lib/services/core/gameState', () => ({ getGameState: () => ({ prestige: 0 }) }));
vi.mock('@/lib/utils/companyUtils', () => ({ getCurrentCompanyId: () => 'winery' }));
vi.mock('@/lib/services/finance/financeService', () => ({ calculateCompanyValue: async () => 1000 }));
vi.mock('@/lib/services/sales/cooperativeService', () => ({}));
vi.mock('@/lib/services/wine/winescore/wineScoreCalculation', () => ({ calculateWineScore: () => 0.6 }));
vi.mock('@/lib/services/market/grapes/globalGrapeMarketPricingService', () => ({ getGlobalGrapeMarketSellbackPayout: () => 0 }));
vi.mock('@/lib/database/sales/grapeBuyerLoyaltyDB', () => ({ getBuyerLoyaltyRows: async () => [] }));
vi.mock('@/lib/services/sales/sellGrapesService', () => ({
  getAvailableBuyers: async () => [100, 25, 0].map((remainingSeasonLimitKg, index) => ({
    id: String(index), name: 'Merchant ' + index, remainingSeasonLimitKg, description: '', floorPricePerKg: 0, priceMultiplier: 1,
  })),
  calculateGrapeSalePrice: (_batch: unknown, _buyer: unknown, _prestige: number, _floor: number, quantityKg: number) => ({
    wineScore: 0.6, quantityKg, finalPricePerKg: 2, totalRevenue: quantityKg * 2,
  }),
  getGrapeBuyerMarketIndex: () => 1,
  sellGrapes: sell,
}));

afterEach(() => vi.unstubAllGlobals());

it('shows sell quantities on the buyer cards, honours caps, and submits the edited buyer', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  const root = createRoot(document.createElement('div'));
  try {
    const batch = { id: 'lot', quantity: 150, grape: 'Chardonnay', state: 'grapes' } as WineBatch;
    await act(async () => { root.render(React.createElement(SellGrapesModal, { isOpen: true, batch, onClose: vi.fn() })); });
    const [, limited, exhausted] = document.querySelectorAll('article');
    const percent = limited.querySelector<HTMLInputElement>('input[type=number]')!;
    expect(percent.closest('details:not([open])')).toBeNull();
    expect(percent.max).toBe('17');
    expect(limited.textContent).toContain('25 kg (cap)');
    expect(exhausted.textContent).toContain('No remaining capacity');

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(percent, '12');
      percent.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(limited.querySelector('[aria-pressed]')?.getAttribute('aria-pressed')).toBe('true');
    const submit = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.startsWith('Sell for'))!;
    await act(async () => { submit.click(); });
    expect(sell).toHaveBeenCalledWith('lot', expect.objectContaining({ id: '1' }), 18);
  } finally {
    act(() => root.unmount());
  }
});
