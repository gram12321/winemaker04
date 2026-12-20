import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrapeMarketPanel } from '@/components/ui/market/GrapeMarketPanel';
import { StorageVesselMarketPanel } from '@/components/ui/market/StorageVesselMarketPanel';

const mocks = vi.hoisted(() => ({
  calculateCompanyValue: vi.fn(async () => 0),
  getAvailableStorageVessels: vi.fn<() => Promise<Array<Record<string, unknown>>>>(async () => []),
  getBuyGrapeMarketOffers: vi.fn<() => Promise<Array<Record<string, unknown>>>>(async () => []),
  getBuyMarketRelationshipPreview: vi.fn(() => ({ appliedPoints: 0, cappedPoints: 0, rawPoints: 0 })),
  getStorageVesselMarketOffers: vi.fn<() => Promise<Array<Record<string, unknown>>>>(async () => []),
  purchaseBuyMarketOfferForDomain: vi.fn(),
}));

vi.mock('@/components/ui', async () => {
  const react = await import('react');
  return {
    Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => react.createElement('button', props, children),
    DialogFooter: ({ children }: { children: React.ReactNode }) => react.createElement('div', null, children),
  };
});
vi.mock('@/components/ui/market/BuyMarketCounterpartyPanel', () => ({
  BuyMarketCounterpartyPanel: () => null,
  getBuyMarketCounterpartyTrustColor: () => '',
}));
vi.mock('@/lib/services/market/storageVessels/storageVesselMarketAdapter', () => ({
  getStorageVesselMarketOffers: mocks.getStorageVesselMarketOffers,
}));
vi.mock('@/lib/services/sales/buyGrapeMarketService', () => ({
  getBuyGrapeMarketOffers: mocks.getBuyGrapeMarketOffers,
  getBuyOfferPriceBreakdown: () => ({
    basePricePerKg: 10,
    qualityMultiplier: 1,
    previewValueMultiplier: 1,
    seasonPriceMultiplier: 1,
    economyPriceMultiplier: 1,
    yearCyclePriceMultiplier: 1,
    volatilityPriceMultiplier: 1,
    buyerSensitivityMultiplier: 1,
    supplierRelationshipMultiplier: 1,
    companyPrestigeMultiplier: 1,
    statePremiumMultiplier: 1,
    marketSpreadMultiplier: 1,
    marketFloorPrice: 1,
    finalPricePerKg: 10,
  }),
  getBuyOfferStateLabel: () => 'Grapes',
}));
vi.mock('@/lib/services/market/buyMarketService', () => ({ purchaseBuyMarketOfferForDomain: mocks.purchaseBuyMarketOfferForDomain }));
vi.mock('@/lib/services/market/buyMarketCounterpartyRelationshipService', () => ({
  BUY_MARKET_COUNTERPARTY_LEVELS: { 0: { name: 'Unknown Seller' } },
  getBuyMarketRelationshipPreview: mocks.getBuyMarketRelationshipPreview,
}));
vi.mock('@/lib/services/finance/financeService', () => ({ calculateCompanyValue: mocks.calculateCompanyValue }));
vi.mock('@/lib/services/core/gameState', () => ({ getGameState: () => ({ currentYear: 2026, season: 'Spring' }) }));
vi.mock('@/lib/constants', () => ({
  STORAGE_VESSEL_INITIAL_HARVEST_LITRES_PER_KG: 1,
  STORAGE_VESSEL_REFERENCE_CAPACITY_LITRES: 225,
}));
vi.mock('@/lib/services/wine/features/constants/commonFeaturesUtil', () => ({ getFeatureConfig: () => null }));
vi.mock('@/lib/features/weather', () => ({ getWeatherIcon: () => '', getWeatherLabel: () => '' }));
vi.mock('@/lib/services/wine/winery/storageVesselAllocationService', () => ({
  getAvailableStorageVessels: mocks.getAvailableStorageVessels,
  initializeHarvestVolumeLitres: (quantity: number) => quantity,
}));
vi.mock('@/lib/utils', async () => ({
  cn: (await import('@/lib/utils/utils')).cn,
  formatNumber: (value: number) => String(value),
  getColorClass: () => '',
  getQualityCategory: () => 'Good',
  getQualityInfo: () => ({ category: 'Good' }),
}));

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find((candidate) => candidate.textContent?.includes(text));
  if (!button) throw new Error(`Could not find button containing "${text}".`);
  return button;
}

function grapeOffer(name: string, availableKg = 10) {
  return {
    id: name, supplierName: name, grapeVariety: 'Cabernet Sauvignon', availableKg,
    qualityScore: 0.8, effectivePricePerKg: 10, batchState: 'grapes', originTag: 'seasonal_rotation',
    source: { kind: 'supplier_stock', seller: { kind: 'supplier', id: name, name } },
    counterpartyRelationship: null, weeksOnMarket: 0, previewBatch: { features: [], structureIndex: 0.8, tasteQualityIndex: 0.7 },
  };
}

function vesselOffer(name: string, availableUnits = 2) {
  return {
    id: name, kind: 'supplier', sellerName: name, availableUnits, pricePerVessel: 100,
    source: { kind: 'supplier_stock', seller: { kind: 'supplier', id: name, name } },
    payload: { capacityLitres: 225, productionYear: 2024, qualityScore: 0.8, material: 'oak', vesselType: 'barrel' },
    priceBreakdown: { basePrice: 100, capacityMultiplier: 1, qualityMultiplier: 1, ageYears: 2, ageMultiplier: 0.95, cleanlinessMultiplier: 1, conditionMultiplier: 1, fillHistoryMultiplier: 1, supplierBaseMultiplier: 1, supplierRelationshipMultiplier: 1, companyPrestigeMultiplier: 1, qualityScore: 0.8, capacityLitres: 225, minimumPrice: 1, maximumPrice: 1_000, finalPricePerVessel: 100 },
  };
}

function enterQuantity(card: Element, value: string) {
  const input = card.querySelector<HTMLInputElement>('input[type=number]')!;
  input.focus();
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return input;
}

describe('Buy Market panels', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal('innerWidth', 390);
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    delete (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT;
  });

  it('lets a phone user inspect a different seller without changing the selected offer', async () => {
    mocks.getBuyGrapeMarketOffers.mockResolvedValueOnce([grapeOffer('First'), grapeOffer('Second')]);
    await act(async () => { root.render(React.createElement(GrapeMarketPanel, { onClose: vi.fn() })); });

    const second = container.querySelectorAll('article')[1];
    expect(second.querySelector('button button')).toBeNull();
    const info = second.querySelector<HTMLButtonElement>('button[aria-label*="Market Relationship"]')!;
    await act(async () => { info.click(); });
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Market Relationship');
    expect(second.querySelector('button[aria-pressed]')?.getAttribute('aria-pressed')).toBe('false');
  });

  it.each(['grapes', 'storage_vessels'] as const)('quotes the edited %s offer before blur and sorts by selected quantity, not supply', async (domain) => {
    const grapes = domain === 'grapes';
    const panel = grapes ? GrapeMarketPanel : StorageVesselMarketPanel;
    if (grapes) mocks.getBuyGrapeMarketOffers.mockResolvedValueOnce([grapeOffer('First', 10), grapeOffer('Second', 20)]);
    else mocks.getStorageVesselMarketOffers.mockResolvedValueOnce([vesselOffer('First', 10), vesselOffer('Second', 20)]);
    await act(async () => { root.render(React.createElement(panel, { onClose: vi.fn() })); });

    const [first, second] = container.querySelectorAll('article');
    await act(async () => { enterQuantity(first, '8').blur(); });
    await act(async () => { enterQuantity(second, '3'); });
    expect(second.querySelector('button[aria-pressed]')?.getAttribute('aria-pressed')).toBe('true');
    expect(findButton(container, 'Buy for').textContent).toBe(grapes ? 'Buy for 30' : 'Buy for 300');

    const sort = Array.from(container.querySelectorAll('th')).find((th) => th.textContent?.includes('Quantity'))!;
    await act(async () => { sort.querySelector<HTMLButtonElement>('button[aria-label^="Sort by"]')!.click(); });
    expect(container.querySelector('article')).toBe(second);
    await act(async () => { enterQuantity(first, '1').blur(); });
    expect(container.querySelector('article')).toBe(first);
    expect(container.querySelector('tbody tr')?.textContent).toContain('First');
  });

  it('sorts vessel age by years in use, not by the production year', async () => {
    const older = vesselOffer('Older');
    older.payload.productionYear = 2020;
    mocks.getStorageVesselMarketOffers.mockResolvedValueOnce([older, vesselOffer('Newer')]);
    await act(async () => { root.render(React.createElement(StorageVesselMarketPanel, { onClose: vi.fn() })); });
    const sort = container.querySelector<HTMLButtonElement>('[aria-label="Sort by Vessel age"]')!;
    await act(async () => sort.click());
    expect(container.querySelector('article')?.textContent).toContain('Newer');
    expect(container.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Vessel age');
  });

  it('routes cask purchases through the shared Buy Market dispatcher', async () => {
    mocks.getStorageVesselMarketOffers.mockResolvedValueOnce([vesselOffer('cask-offer-1')]);
    mocks.purchaseBuyMarketOfferForDomain.mockResolvedValue({ success: true });
    const onClose = vi.fn();

    await act(async () => {
      root.render(React.createElement(StorageVesselMarketPanel, { onClose }));
      await flushPromises();
    });

    await act(async () => {
      findButton(container, 'Buy for').click();
      await flushPromises();
    });

    expect(mocks.purchaseBuyMarketOfferForDomain).toHaveBeenCalledWith('storage_vessels', 'cask-offer-1', 1);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows grapes as buying until the shared purchase request settles', async () => {
    const purchase = deferred<{ success: boolean }>();
    mocks.getBuyGrapeMarketOffers.mockResolvedValueOnce([{
      id: 'grape-offer-1',
      supplierName: 'Grower',
      grapeVariety: 'Cabernet Sauvignon',
      availableKg: 10,
      qualityScore: 0.8,
      effectivePricePerKg: 10,
      batchState: 'grapes',
      originTag: 'seasonal_rotation',
      source: { kind: 'supplier_stock', seller: { kind: 'supplier', id: 'supplier-1', name: 'Grower' } },
      counterpartyRelationship: null,
      weeksOnMarket: 0,
      previewBatch: { features: [] },
    }]);
    mocks.getAvailableStorageVessels.mockResolvedValueOnce([{ id: 'vessel-1', capacityLitres: 10, material: 'oak', vesselType: 'barrel' }]);
    mocks.purchaseBuyMarketOfferForDomain.mockReturnValueOnce(purchase.promise);
    const onClose = vi.fn();

    await act(async () => {
      root.render(React.createElement(GrapeMarketPanel, { onClose }));
      await flushPromises();
    });
    await act(async () => {
      const vessel = container.querySelector('input[type="radio"]');
      if (!vessel) throw new Error('Expected a storage vessel option.');
      (vessel as HTMLInputElement).click();
      await flushPromises();
    });

    await act(async () => {
      findButton(container, 'Buy for').click();
      await flushPromises();
    });

    expect(findButton(container, 'Buying').disabled).toBe(true);
    expect(mocks.purchaseBuyMarketOfferForDomain).toHaveBeenCalledWith('grapes', 'grape-offer-1', 10, { storageVesselIds: ['vessel-1'] });

    await act(async () => {
      purchase.resolve({ success: true });
      await flushPromises();
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('renders grape purchase errors and restores the purchase control', async () => {
    mocks.getBuyGrapeMarketOffers.mockResolvedValueOnce([{
      id: 'grape-offer-1',
      supplierName: 'Grower',
      grapeVariety: 'Cabernet Sauvignon',
      availableKg: 10,
      qualityScore: 0.8,
      effectivePricePerKg: 10,
      batchState: 'grapes',
      originTag: 'seasonal_rotation',
      source: { kind: 'supplier_stock', seller: { kind: 'supplier', id: 'supplier-1', name: 'Grower' } },
      counterpartyRelationship: null,
      weeksOnMarket: 0,
      previewBatch: { features: [] },
    }]);
    mocks.getAvailableStorageVessels.mockResolvedValueOnce([{ id: 'vessel-1', capacityLitres: 10, material: 'oak', vesselType: 'barrel' }]);
    mocks.purchaseBuyMarketOfferForDomain.mockResolvedValueOnce({ success: false, error: 'Supplier is unavailable.' });

    await act(async () => {
      root.render(React.createElement(GrapeMarketPanel, { onClose: vi.fn() }));
      await flushPromises();
    });
    await act(async () => {
      const vessel = container.querySelector('input[type="radio"]');
      if (!vessel) throw new Error('Expected a storage vessel option.');
      (vessel as HTMLInputElement).click();
      await flushPromises();
    });
    await act(async () => {
      findButton(container, 'Buy for').click();
      await flushPromises();
    });

    expect(container.textContent).toContain('Supplier is unavailable.');
    expect(findButton(container, 'Buy for').disabled).toBe(false);
    expect(container.textContent).not.toContain('Buying…');
  });
});
