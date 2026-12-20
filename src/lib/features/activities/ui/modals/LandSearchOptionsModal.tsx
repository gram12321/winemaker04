import { Dialog, DialogContent, DialogTitle } from '@/components/ui/shadCN/dialog';
import React, { useState, useEffect } from 'react';
import { LandSearchOptions, calculateLandSearchCost, getAccessibleRegions, calculateRegionDistribution, getAllVineyards } from '@/lib/services';
import { calculateLandSearchWork } from '../../services/workcalculators/landSearchWorkCalculator';
import { startLandSearch } from '../../services/activitymanagers/landSearchManager';
import { ASPECTS, GRAPE_VARIETIES } from '@/lib/types/types';
import { formatNumber } from '@/lib/utils/utils';
import { Button, PreciseNumberInput, SearchRange, UnifiedTooltip } from '@/components/ui';
import { getGameState } from '@/lib/services';
import { COUNTRY_REGION_MAP, ALL_SOIL_TYPES } from '@/lib/constants/vineyardConstants';
import {
  BASE_MAX_HECTARES_PER_VINEYARD,
  BASE_TOTAL_VINEYARD_HECTARES_LIMIT,
  BASE_VINEYARD_COUNT_LIMIT,
} from '@/lib/features/researchUpgrade/constants/researchCatalog';
import { researchUpgradeFeature } from '@/lib/features/researchUpgrade';
import {
  buildVineyardCapacityState,
  getLandSearchPenaltyReferenceRangeFromCapacity,
  getMaxSearchableHectares,
  MIN_SEARCHABLE_HECTARES,
  getNextVineyardCapacityHint,
  getNextVineyardCapacityResearch,
  getRemainingTotalHectares,
  getRemainingVineyardSlots,
  type VineyardCapacityState
} from '@/lib/services/vineyard/vineyardCapacityService';
const CAPACITY_EPSILON = 0.0001;

interface LandSearchOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSearchStarted?: () => void;
}

export const LandSearchOptionsModal: React.FC<LandSearchOptionsModalProps> = ({
  isOpen,
  onClose,
  onSearchStarted
}) => {
  const [options, setOptions] = useState<LandSearchOptions>({
    numberOfOptions: 3,
    regions: [],
    selectedCountries: [],
    hectareRange: [0.05, 2000],
    hectarePenaltyReferenceRange: [0.05, 2000],
    soilTypes: [...ALL_SOIL_TYPES],
    aspectPreferences: [...ASPECTS],
    minGrapeSuitability: 0,
    grapeVarieties: []
  });

  // Preview calculations for search results
  const [previewStats, setPreviewStats] = useState<{
    totalCost: number;
    totalWork: number;
    timeEstimate: string;
    accessibleRegions: number;
    selectedRegions: number;
    totalProbability: number; // sum of probabilities of selected regions (0-1)
  }>({
    totalCost: 0,
    totalWork: 0,
    timeEstimate: 'Calculating...',
    accessibleRegions: 0,
    selectedRegions: 0,
    totalProbability: 0
  });

  const [redistributedProbabilities, setRedistributedProbabilities] = useState<Array<{region: string, probability: number}>>([]);
  const [vineyardCapacity, setVineyardCapacity] = useState<VineyardCapacityState>({
    maxHectaresPerVineyard: BASE_MAX_HECTARES_PER_VINEYARD,
    maxTotalHectares: BASE_TOTAL_VINEYARD_HECTARES_LIMIT,
    maxVineyardCount: BASE_VINEYARD_COUNT_LIMIT,
    currentTotalHectares: 0,
    currentVineyardCount: 0
  });
  const [isLoadingVineyardLimit, setIsLoadingVineyardLimit] = useState(false);

  // Get company prestige for calculations
  const gameState = getGameState();

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadVineyardLimit = async () => {
      setIsLoadingVineyardLimit(true);
      try {
        const [vineyards, unlockedPerVineyardValues, unlockedTotalHectareValues, unlockedVineyardCountValues] = await Promise.all([
          getAllVineyards(),
      researchUpgradeFeature.unlocks.getUnlockedItems('vineyard_size'),
      researchUpgradeFeature.unlocks.getUnlockedItems('total_vineyard_hectares'),
      researchUpgradeFeature.unlocks.getUnlockedItems('vineyard_count')
        ]);

        if (!isMounted) return;

        setVineyardCapacity(buildVineyardCapacityState({
          currentTotalHectares: vineyards.reduce((sum, vineyard) => sum + (vineyard.hectares || 0), 0),
          currentVineyardCount: vineyards.length,
          unlockedPerVineyardValues,
          unlockedTotalHectareValues,
          unlockedVineyardCountValues
        }));
      } catch (error) {
        console.error('Failed to load vineyard size limit:', error);
      } finally {
        if (isMounted) {
          setIsLoadingVineyardLimit(false);
        }
      }
    };

    loadVineyardLimit();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const remainingTotalHectares = getRemainingTotalHectares(vineyardCapacity);
  const remainingVineyardSlots = getRemainingVineyardSlots(vineyardCapacity);
  const maxSearchableHectares = getMaxSearchableHectares(vineyardCapacity);
  const penaltyReferenceRange = getLandSearchPenaltyReferenceRangeFromCapacity(vineyardCapacity);
  const [penaltyReferenceMin, penaltyReferenceMax] = penaltyReferenceRange;
  const isAtTotalHectareLimit = remainingTotalHectares <= CAPACITY_EPSILON;
  const isAtVineyardCountLimit = remainingVineyardSlots <= 0;
  const hasSearchableAreaCapacity = remainingTotalHectares + CAPACITY_EPSILON >= MIN_SEARCHABLE_HECTARES;
  const perVineyardHint = getNextVineyardCapacityHint('vineyard_size', vineyardCapacity.maxHectaresPerVineyard);
  const totalAreaHint = getNextVineyardCapacityHint('total_vineyard_hectares', vineyardCapacity.maxTotalHectares);
  const vineyardCountHint = getNextVineyardCapacityHint('vineyard_count', vineyardCapacity.maxVineyardCount);
  const nextPerVineyardResearch = getNextVineyardCapacityResearch('vineyard_size', vineyardCapacity.maxHectaresPerVineyard);
  const nextPerVineyardUnlock = nextPerVineyardResearch?.unlocks?.find((unlock) => unlock.type === 'vineyard_size');

  useEffect(() => {
    setOptions((previous) => {
      const nextMin = Math.min(previous.hectareRange[0], maxSearchableHectares);
      const nextMax = Math.min(previous.hectareRange[1], maxSearchableHectares);
      const normalizedMin = Math.min(nextMin, nextMax);
      const normalizedMax = Math.max(nextMin, nextMax);
      const [previousPenaltyMin, previousPenaltyMax] = previous.hectarePenaltyReferenceRange || [0.05, 2000];

      if (
        normalizedMin === previous.hectareRange[0] &&
        normalizedMax === previous.hectareRange[1] &&
        penaltyReferenceMin === previousPenaltyMin &&
        penaltyReferenceMax === previousPenaltyMax
      ) {
        return previous;
      }

      return {
        ...previous,
        hectareRange: [normalizedMin, normalizedMax],
        hectarePenaltyReferenceRange: [penaltyReferenceMin, penaltyReferenceMax]
      };
    });
  }, [maxSearchableHectares, penaltyReferenceMin, penaltyReferenceMax]);

  // Calculate preview stats whenever options change
  useEffect(() => {
    const totalCost = calculateLandSearchCost(options, gameState.prestige || 0);
    const { totalWork } = calculateLandSearchWork(options, gameState.prestige || 0);
    const weeks = Math.ceil(totalWork / 100); // Assuming 100 work units per week
    const timeEstimate = `${weeks} week${weeks === 1 ? '' : 's'}`;

    // Get accessible regions, filtered by grape suitability and soil types
    const accessible = getAccessibleRegions(
      gameState.prestige || 0, 
      options.grapeVarieties || [], 
      options.minGrapeSuitability || 0,
      options.soilTypes || []
    );
    
    // Filter by selected regions - options.regions contains EXCLUDED regions
    const excludedRegions = options.regions;
    const includedRegions = accessible.filter(region => !excludedRegions.includes(region));
    
    // Calculate region distribution
    const distribution = calculateRegionDistribution(includedRegions, gameState.prestige || 0);
    setRedistributedProbabilities(distribution.probabilities);

    // New: compute selected regions and total probability
    const selectedRegions = distribution.probabilities.length;
    const totalProbability = distribution.totalSum;

    setPreviewStats({
      totalCost,
      totalWork,
      timeEstimate,
      accessibleRegions: distribution.probabilities.length,
      selectedRegions,
      totalProbability
    });
  }, [options, gameState.prestige]);

  // Handle submit
  const handleSubmit = async () => {
    if (isAtVineyardCountLimit) {
      alert(`Vineyard count cap reached (${formatNumber(vineyardCapacity.maxVineyardCount, { smartDecimals: true })}). ${vineyardCountHint || 'Complete more research to expand your vineyard network.'}`);
      return;
    }

    if (isAtTotalHectareLimit || !hasSearchableAreaCapacity) {
      alert(`Remaining total area capacity is ${formatNumber(remainingTotalHectares, { smartMaxDecimals: true })} ha. ${totalAreaHint || 'Complete more research to expand total vineyard area.'}`);
      return;
    }

    const clampedSearchLimit = Math.max(MIN_SEARCHABLE_HECTARES, maxSearchableHectares);

    const limitedOptions: LandSearchOptions = {
      ...options,
      hectareRange: [
        Math.min(options.hectareRange[0], clampedSearchLimit),
        Math.min(options.hectareRange[1], clampedSearchLimit)
      ],
      hectarePenaltyReferenceRange: [MIN_SEARCHABLE_HECTARES, clampedSearchLimit]
    };

    const activityId = await startLandSearch(limitedOptions);
    if (activityId) {
      onClose();
      if (onSearchStarted) {
        onSearchStarted();
      }
    }
  };

  if (!isOpen) return null;

  const actionButtonHint = isLoadingVineyardLimit
    ? 'Loading vineyard capacity...'
    : isAtVineyardCountLimit
      ? (vineyardCountHint || 'You need more vineyard-count research before searching for another property.')
      : (!hasSearchableAreaCapacity || isAtTotalHectareLimit)
        ? (totalAreaHint || 'You need more total-area research before searching for additional land.')
        : null;

  // Get all available regions for the multi-select (removed unused variable)

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent onPointerDownOutside={(event) => event.preventDefault()} aria-describedby={undefined} overlayClassName="lg:bg-black/50" className="bg-gray-900 rounded-lg shadow-lg w-full max-w-6xl short-screen-form overflow-hidden flex flex-col scrollbar-styled w-[calc(100%-1rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem)] lg:max-h-[90vh] min-w-0 gap-0 p-0 [&>button]:text-gray-200">
        {/* Header */}
        <div className="flex justify-between items-start shrink-0 gap-3 p-4 pr-16 sm:p-6 sm:pr-16 border-b border-gray-700">
          <div>
            <DialogTitle className="text-xl sm:text-2xl font-bold text-white">Land Search</DialogTitle>
            <p className="text-sm text-gray-400 mt-1">Configure parameters for finding vineyard properties</p>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 scrollbar-styled">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Region Selection */}
            <div className="min-w-0 space-y-6">
              {/* Region Selection */}
              <div>
                <label className="block text-sm font-medium text-white mb-3">
                  Regions (leave empty for all accessible)
                </label>
                
                {/* Country Bulk Selector */}
                <div className="mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <div className="text-xs font-medium text-gray-300 uppercase tracking-wide">
                      Bulk Select Countries
                    </div>
                    <button
                      onClick={() => setOptions(prev => ({ ...prev, regions: [] }))}
                      className="max-lg:min-h-11 px-2 text-xs text-blue-400 hover:text-blue-300 underline"
                    >
                      Reset Selection
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 lg:gap-1">
                    {Object.keys(COUNTRY_REGION_MAP).map((country) => {
                      // Check if all regions in this country are excluded
                      const countryRegions = [...(COUNTRY_REGION_MAP[country as keyof typeof COUNTRY_REGION_MAP] as readonly string[])];
                      const excludedCountryRegions = countryRegions.filter(region => options.regions.includes(region));
                      const allRegionsExcluded = excludedCountryRegions.length === countryRegions.length;
                      
                      return (
                        <button
                          type="button"
                          aria-pressed={!allRegionsExcluded}
                          key={country} 
                          className={`max-lg:min-h-11 min-w-0 break-words p-2 rounded border-dashed cursor-pointer transition-all duration-200 ${
                            allRegionsExcluded 
                              ? 'bg-gray-600 border-gray-500 text-gray-400 opacity-60' 
                              : 'bg-gray-800/50 border-gray-600 hover:bg-gray-700/50 text-gray-300 hover:text-white'
                          }`}
                          onClick={() => {
                            if (allRegionsExcluded) {
                              // If all regions are excluded, include all regions from this country
                              const newRegions = options.regions.filter(region => !countryRegions.includes(region));
                              setOptions(prev => ({ ...prev, regions: newRegions }));
                            } else {
                              // If some/all regions are included, exclude all regions from this country
                              const newRegions = [...new Set([...options.regions, ...countryRegions])];
                              setOptions(prev => ({ ...prev, regions: newRegions }));
                            }
                          }}
                        >
                          <div className="text-center">
                            <div className="text-xs font-medium">{country}</div>
                            <div className="text-[10px] text-gray-500 mt-1">
                              {excludedCountryRegions.length}/{countryRegions.length} excluded
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-gray-400 mt-2">
                    Click countries to exclude/include all regions from that country. Countries with all regions excluded are filtered out.
                  </p>
                </div>

                {/* Region Grid */}
                <div className="space-y-4">
                  {(() => {
                    // Get ALL regions (not filtered by grape suitability or soil) to show them all
                    const allRegions = getAccessibleRegions(gameState.prestige || 0);
                    
                    // Get accessible regions filtered by grape suitability and soil types
                    const accessible = getAccessibleRegions(
                      gameState.prestige || 0, 
                      options.grapeVarieties || [], 
                      options.minGrapeSuitability || 0,
                      options.soilTypes || []
                    );
                    
                    // Group ALL regions by country maintaining original order
                    const regionsByCountry = allRegions.reduce((acc, region) => {
                      // Find country for this region
                      let country = '';
                      for (const [countryName, regions] of Object.entries(COUNTRY_REGION_MAP)) {
                        if ((regions as any).includes(region)) {
                          country = countryName;
                          break;
                        }
                      }
                      
                      if (!acc[country]) acc[country] = [];
                      acc[country].push(region);
                      return acc;
                    }, {} as Record<string, string[]>);

                    // Filter out countries where all regions are excluded (manually OR by grape suitability OR by soil)
                    const filteredCountries = Object.entries(regionsByCountry).filter(([country]) => {
                      const countryRegions = [...(COUNTRY_REGION_MAP[country as keyof typeof COUNTRY_REGION_MAP] as readonly string[])];
                      const manuallyExcludedRegions = countryRegions.filter(region => options.regions.includes(region));
                      const grapeAndSoilFilteredRegions = countryRegions.filter(region => 
                        !accessible.includes(region)
                      );
                      const totalExcludedRegions = new Set([...manuallyExcludedRegions, ...grapeAndSoilFilteredRegions]).size;
                      return totalExcludedRegions < countryRegions.length; // Show country if not all regions are excluded
                    });

                    return filteredCountries.map(([country, regions]) => (
                      <div key={country} className="border-b border-dashed border-gray-600 pb-3 last:border-b-0">
                        <div className="text-xs font-medium text-gray-300 mb-2 uppercase tracking-wide">
                          {country}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 lg:gap-1">
                          {regions.map((region) => {
                            // Check if region is manually excluded
                            const isManuallyExcluded = options.regions.includes(region);
                            
                            // Check if region is filtered out by grape suitability or soil types
                            const isGrapeOrSoilFiltered = !accessible.includes(region);
                            
                            // Region is "excluded" if either manually excluded OR grape/soil filtered
                            const isExcluded = isManuallyExcluded || isGrapeOrSoilFiltered;
                            
                            // For excluded regions, show 0% probability
                            // For included regions, use redistributed probability
                            const redistributedRegion = redistributedProbabilities.find(r => r.region === region);
                            const probability = isExcluded ? 0 : (redistributedRegion ? redistributedRegion.probability : 0);
                            
                            const probabilityColors = probability > 0.5 
                              ? 'text-green-500 bg-green-50' 
                              : probability > 0.1 
                                ? 'text-yellow-500 bg-yellow-50' 
                                : 'text-red-500 bg-red-50';

                            return (
                              <button
                                type="button"
                          aria-pressed={!isExcluded}
                          disabled={isGrapeOrSoilFiltered}
                          key={region}
                                className={`max-lg:min-h-11 min-w-0 break-words p-2 rounded border-dashed cursor-pointer transition-all duration-200 ${
                                  isExcluded 
                                    ? 'bg-gray-600 border-gray-500 text-gray-400 opacity-60' 
                                    : 'bg-gray-800/50 border-gray-600 hover:bg-gray-700/50 text-gray-300 hover:text-white'
                                }`}
                                onClick={() => {
                                  // Only allow clicking if not grape/soil filtered (filtering is automatic)
                                  if (!isGrapeOrSoilFiltered) {
                                    // Clicking excludes/includes the region in the search
                                    const newRegions = isManuallyExcluded
                                      ? options.regions.filter(r => r !== region)
                                      : [...options.regions, region];
                                    setOptions(prev => ({ ...prev, regions: newRegions }));
                                  }
                                }}
                              >
                                <div className="text-center">
                                  <div className="text-xs font-medium mb-1">{region}</div>
                                  <div className={`text-xs px-1.5 py-0.5 rounded ${
                                    isExcluded ? 'bg-gray-500 text-gray-300' : probabilityColors
                                  }`}>
                                    {isExcluded ? '0%' : `${formatNumber(probability * 100, { smartMaxDecimals: true })}%`}
                                  </div>
                                  {isGrapeOrSoilFiltered && (
                                    <div className="text-[10px] text-gray-500 mt-1">Filtered</div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  Click countries to exclude/include all regions from that country. Click individual regions to exclude them from search (red = excluded). Countries with all regions excluded are automatically filtered out. Grape suitability and soil type selections can also filter out regions. Higher company prestige increases chances of finding properties in premium regions.
                </p>
              </div>
            </div>

            {/* Middle Column - Combined Controls */}
            <div className="min-w-0 space-y-6">
            {/* Hectare Range */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Hectare Range ({formatNumber(options.hectareRange[0], { smartDecimals: true, smartMaxDecimals: true })} - {formatNumber(options.hectareRange[1], { smartDecimals: true, smartMaxDecimals: true })} hectares)
                </label>
                {(() => {
                  const MIN_HA = MIN_SEARCHABLE_HECTARES;
                  const MAX_HA = maxSearchableHectares;
                  const SLIDER_MAX = 1000;
                  return (
                    <div className="space-y-2">
                      <SearchRange
                        label="hectares" color="green"
                        min={MIN_HA} max={MAX_HA} value={options.hectareRange}
                        step={{
                          count: SLIDER_MAX,
                          position: ha => MAX_HA <= MIN_HA ? 0
                            : Math.round(Math.log(Math.min(ha, MAX_HA) / MIN_HA) / Math.log(MAX_HA / MIN_HA) * SLIDER_MAX),
                          fromPosition: s => MIN_HA * Math.pow(MAX_HA / MIN_HA, s / SLIDER_MAX),
                        }}
                        formatValue={v => `${formatNumber(v, { smartDecimals: true, smartMaxDecimals: true })} hectares`}
                        onChange={hectareRange => setOptions(previous => ({ ...previous, hectareRange }))}
                      />
                      <div className="flex justify-between text-xs text-gray-400 mt-1">
                        <span>{formatNumber(MIN_HA, { smartMaxDecimals: true })} ha</span>
                        <span>{formatNumber(MAX_HA, { smartDecimals: true, smartMaxDecimals: true })} ha</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

            {/* Altitude Range (normalized 0-1) */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Altitude Range (normalized, optional)
                </label>
                {(() => {
                  const MIN_N = 0;
                  const MAX_N = 1;
                  const STEP = 0.01;
                  const currentMin = options.altitudeRange?.[0] ?? MIN_N;
                  const currentMax = options.altitudeRange?.[1] ?? MAX_N;
                  return (
                    <div className="space-y-2">
                      <SearchRange
                        label="normalized altitude" color="green"
                        min={MIN_N} max={MAX_N} step={STEP} value={[currentMin, currentMax]}
                        formatValue={v => `${formatNumber(v * 100, { smartDecimals: true })}% of regional altitude range`}
                        onChange={altitudeRange => setOptions(previous => ({ ...previous, altitudeRange }))}
                      />
                      <div className="flex justify-between text-xs text-gray-400 mt-1">
                        <span>{formatNumber(currentMin * 100, { smartDecimals: true })}%</span>
                        <span>{formatNumber(currentMax * 100, { smartDecimals: true })}%</span>
                      </div>
                      <p className="text-xs text-gray-400">Normalized by region. Higher is always better.</p>
                    </div>
                  );
                })()}
              </div>

              {/* Grape Variety Selection */}
              <div>
                <label className="block text-sm font-medium text-white mb-3">
                  Grape Variety Preferences (optional)
                </label>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2 sm:grid-cols-2">
                  {GRAPE_VARIETIES.map((grape) => (
                    <label key={grape} className="flex max-lg:min-h-11 items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={options.grapeVarieties?.includes(grape) || false}
                        onChange={(e) => {
                          const current = options.grapeVarieties || [];
                          const newGrapes = e.target.checked
                            ? [...current, grape]
                            : current.filter(g => g !== grape);
                          setOptions(prev => ({ ...prev, grapeVarieties: newGrapes }));
                        }}
                        className="mr-2 h-4 w-4 rounded border-gray-500 bg-gray-700 text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-white">{grape}</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  Select grape varieties to filter regions by suitability. Higher suitability requirements will exclude more regions and increase cost.
                </p>
              </div>

              {/* Min Grape Suitability */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Min Grape Suitability ({formatNumber((options.minGrapeSuitability || 0) * 100, { smartDecimals: true })}%)
                </label>
                <input
                  type="range"
                  aria-label="Minimum grape suitability"
                  min="0"
                  max="1"
                  step="0.1"
                  value={options.minGrapeSuitability || 0}
                  onChange={(e) => setOptions(prev => ({ ...prev, minGrapeSuitability: Number(e.target.value) }))}
                  className="max-lg:min-h-11 w-full cursor-pointer accent-green-500 lg:h-2 lg:appearance-none lg:rounded-lg lg:bg-gray-700 slider"
                />
                <PreciseNumberInput
                  label="Minimum grape suitability precise value"
                  className="mt-2 max-lg:min-h-11 w-full rounded border border-gray-600 bg-gray-800 p-2 text-base text-white lg:sr-only lg:focus:not-sr-only"
                  min={0}
                  max={1}
                  step={0.1}
                  value={options.minGrapeSuitability ?? 0}
                  onCommit={value => setOptions(previous => ({ ...previous, minGrapeSuitability: value }))}
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>Any Suitability</span>
                  <span>Perfect Match</span>
                </div>
                <p className="text-sm text-gray-400 mt-1">
                  Higher values ensure better grape variety compatibility but limit options.
                </p>
              </div>

              {/* Aspect Preferences */}
              <div>
                <label className="block text-sm font-medium text-white mb-3">
                  Aspect Preferences (optional)
                </label>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2 sm:grid-cols-2">
                  {ASPECTS.map((aspect) => (
                    <label key={aspect} className="flex max-lg:min-h-11 items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={options.aspectPreferences?.includes(aspect) || false}
                        onChange={(e) => {
                          const current = options.aspectPreferences || [];
                          const newAspects = e.target.checked
                            ? [...current, aspect]
                            : current.filter(a => a !== aspect);
                          setOptions(prev => ({ ...prev, aspectPreferences: newAspects }));
                        }}
                        className="mr-2 h-4 w-4 rounded border-gray-500 bg-gray-700 text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-white">{aspect}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Soil Type Preferences */}
              <div>
                <label className="block text-sm font-medium text-white mb-3">
                  Soil Type Preferences (optional)
                </label>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2 sm:grid-cols-2 max-h-60 overflow-y-auto">
                  {[...ALL_SOIL_TYPES].sort().map((soil) => (
                    <label key={soil} className="flex max-lg:min-h-11 items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={options.soilTypes?.includes(soil) || false}
                        onChange={(e) => {
                          const current = options.soilTypes || [];
                          const newSoils = e.target.checked
                            ? [...current, soil]
                            : current.filter(s => s !== soil);
                          setOptions(prev => ({ ...prev, soilTypes: newSoils }));
                        }}
                        className="mr-2 h-4 w-4 rounded border-gray-500 bg-gray-700 text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm text-white">{soil}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column - Preview & Estimates */}
            <div className="min-w-0 space-y-6">
              {/* Number of Options */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Number of Properties ({formatNumber(options.numberOfOptions, { smartDecimals: true })})
                </label>
                <input
                  type="range"
                  aria-label="Number of properties"
                  min="1"
                  max="10"
                  step="1"
                  value={options.numberOfOptions}
                  onChange={(e) => setOptions(prev => ({ ...prev, numberOfOptions: Number(e.target.value) }))}
                  className="max-lg:min-h-11 w-full cursor-pointer accent-green-500 lg:h-2 lg:appearance-none lg:rounded-lg lg:bg-gray-700 slider"
                />
                <PreciseNumberInput
                  label="Number of properties precise value"
                  className="mt-2 max-lg:min-h-11 w-full rounded border border-gray-600 bg-gray-800 p-2 text-base text-white lg:sr-only lg:focus:not-sr-only"
                  min={1}
                  max={10}
                  step={1}
                  value={options.numberOfOptions ?? 1}
                  onCommit={value => setOptions(previous => ({ ...previous, numberOfOptions: value }))}
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>{formatNumber(1, { smartDecimals: true })}</span>
                  <span>{formatNumber(10, { smartDecimals: true })}</span>
                </div>
              </div>

              {/* Search Preview */}
              <div>
                <h3 className="text-lg font-medium text-white mb-4">Expected Results</h3>
                <div className="bg-gray-800 rounded-lg p-4 space-y-4">
                  {/* Property Count */}
                  <div>
                    <h4 className="text-sm font-medium text-white mb-2">Properties to Find</h4>
                    <div className="bg-blue-600 rounded-lg p-3 text-center">
                      <div className="text-xl sm:text-2xl font-bold text-white">{options.numberOfOptions}</div>
                      <div className="text-xs text-blue-100 mt-1">properties will be generated</div>
                    </div>
                  </div>

                  {/* Accessible Regions */}
                  <div>
                    <h4 className="text-sm font-medium text-white mb-2">Accessible Regions</h4>
                    <div className="bg-gray-700 rounded-lg p-3">
                      <div className="text-lg font-bold text-white text-center">{previewStats.accessibleRegions}</div>
                      <div className="text-xs text-gray-300 mt-1 text-center">
                        {options.regions.length > 0 ? 'Selected regions' : 'All accessible regions'}
                      </div>
                    </div>
                  </div>

                  {/* Search Probability */}
                  {(() => {
                    const totalProb01 = Math.min(1, Math.max(0, previewStats.totalProbability || 0));
                    const percentLabel = formatNumber(totalProb01 * 100, { smartMaxDecimals: true });
                    const isGuaranteed = totalProb01 >= 0.999;
                    
                    // Calculate probability of finding at least 1 property
                    const atLeastOneProb = 1 - Math.pow(1 - totalProb01, options.numberOfOptions);
                    const atLeastOnePercent = formatNumber(atLeastOneProb * 100, { smartMaxDecimals: true });
                    
                    return (
                      <div>
                        <h4 className="text-sm font-medium text-white mb-2">Search Probability</h4>
                        <div className={`${isGuaranteed ? 'bg-green-700' : 'bg-red-600'} rounded-lg p-3`}>
                          <div className="text-lg font-bold text-white text-center">
                            {previewStats.selectedRegions} regions selected
                          </div>
                          {isGuaranteed ? (
                            <>
                              <div className="text-xs text-green-100 mt-1 text-center">
                                100% chance to find {options.numberOfOptions} propert{options.numberOfOptions !== 1 ? 'ies' : 'y'}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-xs text-red-100 mt-1 text-center">
                                {percentLabel}% chance per property
                              </div>
                              <div className="text-[11px] text-red-100 mt-1 text-center">
                                May find 0-{options.numberOfOptions} propert{options.numberOfOptions !== 1 ? 'ies' : 'y'}
                              </div>
                              <div className="text-[10px] text-red-200 mt-1 text-center">
                                {atLeastOnePercent}% to find at least 1 property
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Search Estimates */}
              <div>
                <h3 className="text-lg font-medium text-white mb-4">Search Estimates</h3>
                <div className="bg-gray-800 rounded-lg p-4 space-y-3">
                  <UnifiedTooltip
                    title="Per-Vineyard Cap"
                    triggerClassName="w-full"
                    content={<div className="text-xs">{perVineyardHint || 'This cap controls the maximum size of a single vineyard property.'}</div>}
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-1 text-sm cursor-help [overflow-wrap:anywhere]">
                      <span className="text-gray-300">Max Size Per Vineyard:</span>
                      <span className="text-white font-medium">
                        {isLoadingVineyardLimit ? 'Loading...' : `${formatNumber(vineyardCapacity.maxHectaresPerVineyard, { smartMaxDecimals: true })} ha`}
                      </span>
                    </div>
                  </UnifiedTooltip>
                  <UnifiedTooltip
                    title="Total Area Cap"
                    triggerClassName="w-full"
                    content={<div className="text-xs">{totalAreaHint || 'This cap controls the sum of all owned vineyard hectares.'}</div>}
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-1 text-sm cursor-help [overflow-wrap:anywhere]">
                      <span className="text-gray-300">Max Total Vineyard Area:</span>
                      <span className="text-white font-medium">
                        {isLoadingVineyardLimit
                          ? 'Loading...'
                          : `${formatNumber(vineyardCapacity.currentTotalHectares, { smartMaxDecimals: true })} / ${formatNumber(vineyardCapacity.maxTotalHectares, { smartMaxDecimals: true })} ha`}
                      </span>
                    </div>
                  </UnifiedTooltip>
                  <UnifiedTooltip
                    title="Vineyard Count Cap"
                    triggerClassName="w-full"
                    content={<div className="text-xs">{vineyardCountHint || 'This cap controls how many vineyard properties you can own.'}</div>}
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-1 text-sm cursor-help [overflow-wrap:anywhere]">
                      <span className="text-gray-300">Max Vineyard Count:</span>
                      <span className="text-white font-medium">
                        {isLoadingVineyardLimit
                          ? 'Loading...'
                          : `${formatNumber(vineyardCapacity.currentVineyardCount, { smartDecimals: true })} / ${formatNumber(vineyardCapacity.maxVineyardCount, { smartDecimals: true })}`}
                      </span>
                    </div>
                  </UnifiedTooltip>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-300">Remaining Total Area:</span>
                    <span className={`font-medium ${remainingTotalHectares > 0 ? 'text-green-300' : 'text-amber-300'}`}>
                      {formatNumber(remainingTotalHectares, { smartMaxDecimals: true })} ha
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-300">Remaining Vineyard Slots:</span>
                    <span className={`font-medium ${remainingVineyardSlots > 0 ? 'text-green-300' : 'text-amber-300'}`}>
                      {formatNumber(remainingVineyardSlots, { smartDecimals: true })}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-300">Search Cost:</span>
                    <span className="text-white font-medium">{formatNumber(previewStats.totalCost, { currency: true })}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-300">Work Required:</span>
                    <span className="text-white font-medium">{formatNumber(previewStats.totalWork, { smartDecimals: true })} units</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-300">Estimated Time:</span>
                    <span className="text-white font-medium">{previewStats.timeEstimate}</span>
                  </div>
                  {nextPerVineyardResearch && typeof nextPerVineyardUnlock?.value === 'number' && (
                    <div className="text-xs text-gray-400">
                      Hover the cap rows for the next research hint.
                    </div>
                  )}
                </div>
              </div>

              {/* Search Criteria Summary */}
              <div>
                <h3 className="text-lg font-medium text-white mb-4">Search Criteria</h3>
                <div className="bg-gray-800 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                    <span className="text-gray-400">Properties:</span>
                      <span className="text-white">{formatNumber(options.numberOfOptions, { smartDecimals: true })}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                      <span className="text-gray-400">Regions:</span>
                      <span className="text-white">{options.regions.length > 0 ? `${formatNumber(redistributedProbabilities.length, { smartDecimals: true })} accessible` : 'All accessible'}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                      <span className="text-gray-400">Hectares:</span>
                      <span className="text-white">{formatNumber(options.hectareRange[0], { smartDecimals: true })}-{formatNumber(options.hectareRange[1], { smartDecimals: true })}</span>
                    </div>
                    {options.altitudeRange && (
                      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                        <span className="text-gray-400">Altitude:</span>
                        <span className="text-white">{formatNumber(options.altitudeRange[0], { smartDecimals: true })}-{formatNumber(options.altitudeRange[1], { smartDecimals: true })}m</span>
                    </div>
                  )}
                  {options.aspectPreferences && options.aspectPreferences.length > 0 && (
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                      <span className="text-gray-400">Aspects:</span>
                      <span className="text-white">{options.aspectPreferences.length}</span>
                    </div>
                  )}
                  {options.soilTypes && options.soilTypes.length > 0 && (
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                      <span className="text-gray-400">Soil Types:</span>
                      <span className="text-white">{options.soilTypes.length}</span>
                    </div>
                  )}
                  {options.grapeVarieties && options.grapeVarieties.length > 0 && (
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                      <span className="text-gray-400">Grape Varieties:</span>
                      <span className="text-white">{options.grapeVarieties.join(', ')}</span>
                    </div>
                  )}
                  {options.minGrapeSuitability && options.minGrapeSuitability > 0 && (
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 lg:flex-nowrap lg:gap-0">
                      <span className="text-gray-400">Min Suitability:</span>
                      <span className="text-white">{formatNumber(options.minGrapeSuitability * 100, { smartDecimals: true })}%</span>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Footer */}
        {actionButtonHint && <p className="shrink-0 border-t border-gray-700 px-4 pt-3 text-sm text-amber-200" role="status">{actionButtonHint}</p>}
        <div className="shrink-0 flex flex-col sm:flex-row sm:justify-end gap-2 p-4 sm:p-6 border-t max-lg:[&_button]:min-h-11 [&_button]:whitespace-normal border-gray-700">
          <Button
            variant="outline"
            onClick={onClose}
            className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600"
          >
            Cancel
          </Button>
          <UnifiedTooltip
            title={actionButtonHint ? 'Search Locked' : undefined}
            content={actionButtonHint}
          >
            <div>
              <Button
                onClick={handleSubmit}
                className="max-lg:min-h-11 max-lg:h-auto w-full sm:w-auto whitespace-normal bg-green-600 hover:bg-green-700 text-white"
                disabled={isLoadingVineyardLimit || isAtVineyardCountLimit || isAtTotalHectareLimit || !hasSearchableAreaCapacity}
              >
                {isAtVineyardCountLimit
                  ? `Vineyard Count Limit Reached (${formatNumber(vineyardCapacity.maxVineyardCount, { smartDecimals: true })})`
                  : (isAtTotalHectareLimit || !hasSearchableAreaCapacity)
                    ? `Total Area Limit Reached (${formatNumber(vineyardCapacity.maxTotalHectares, { smartMaxDecimals: true })} ha)`
                    : `Start Search (${formatNumber(previewStats.totalCost, { currency: true })})`}
              </Button>
            </div>
          </UnifiedTooltip>
        </div>
      </DialogContent>
    </Dialog>
  );
};
