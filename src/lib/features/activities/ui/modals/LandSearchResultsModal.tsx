import { Dialog, DialogContent, DialogTitle } from '@/components/ui/shadCN/dialog';
import React, { useState, useEffect } from 'react';
import { VineyardPurchaseOption, getAllVineyards } from '@/lib/services';
import { formatNumber, getFlagIcon, getBadgeColorClasses, setModalMinimized } from '@/lib/utils';
import { Button, Badge, UnifiedTooltip } from '@/components/ui';
import { Minimize2 } from 'lucide-react';
import { purchaseVineyard } from '@/lib/services';
import { getGameState } from '@/lib/services';
import { WarningModal } from '@/components/ui';
import { researchUpgradeFeature } from '@/lib/features/researchUpgrade';
import {
  BASE_MAX_HECTARES_PER_VINEYARD,
  BASE_TOTAL_VINEYARD_HECTARES_LIMIT,
  BASE_VINEYARD_COUNT_LIMIT,
} from '@/lib/features/researchUpgrade/constants/researchCatalog';
import {
  buildVineyardCapacityState,
  getCapacityConstraintReason,
  type VineyardCapacityState
} from '@/lib/services/vineyard/vineyardCapacityService';

interface LandSearchResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  options: VineyardPurchaseOption[];
}

/**
 * Modal displaying land search results
 * Shows all generated properties with option to purchase each
 * Removes properties from list when purchased to prevent duplicate purchases
 */
export const LandSearchResultsModal: React.FC<LandSearchResultsModalProps> = ({
  isOpen,
  onClose,
  options
}) => {
  // Track which properties have been purchased (by ID)
  const [purchasedPropertyIds, setPurchasedPropertyIds] = useState<Set<string>>(new Set());
  // Track which property is selected for preview
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  // Track if modal is minimized
  const [isMinimized, setIsMinimized] = useState(false);
  const [vineyardCapacity, setVineyardCapacity] = useState<VineyardCapacityState>({
    maxHectaresPerVineyard: BASE_MAX_HECTARES_PER_VINEYARD,
    maxTotalHectares: BASE_TOTAL_VINEYARD_HECTARES_LIMIT,
    maxVineyardCount: BASE_VINEYARD_COUNT_LIMIT,
    currentTotalHectares: 0,
    currentVineyardCount: 0
  });
  
  // Filter out properties that have already been purchased
  const availableProperties = options?.filter(p => !purchasedPropertyIds.has(p.id)) || [];
  
  // Get current money for affordability checking
  const gameState = getGameState();
  
  // Auto-select first available property when modal opens or when properties change
  useEffect(() => {
    if (availableProperties.length > 0 && !selectedPropertyId) {
      setSelectedPropertyId(availableProperties[0].id);
    } else if (availableProperties.length > 0 && selectedPropertyId && !availableProperties.find(p => p.id === selectedPropertyId)) {
      // If currently selected property was purchased, select the first available one
      setSelectedPropertyId(availableProperties[0].id);
    } else if (availableProperties.length === 0) {
      // No properties available, clear selection
      setSelectedPropertyId(null);
    }
  }, [availableProperties, selectedPropertyId]);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadCapacity = async () => {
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
      }
    };

    loadCapacity();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen || !options || options.length === 0) return null;

  const handlePurchase = async (property: VineyardPurchaseOption) => {
    const result = await purchaseVineyard(property);
    if (result.success) {
      // Mark this property as purchased (remove from available list)
      setPurchasedPropertyIds(prev => new Set([...prev, property.id]));
      setVineyardCapacity((previous) => ({
        ...previous,
        currentTotalHectares: previous.currentTotalHectares + property.hectares,
        currentVineyardCount: previous.currentVineyardCount + 1
      }));
      return;
    }

    if (result.error) {
      alert(result.error);
    }
  };

  const handleMinimize = () => {
    setIsMinimized(true);
    setModalMinimized('land', true, handleRestore);
  };

  const handleRestore = () => {
    setIsMinimized(false);
    setModalMinimized('land', false);
  };

  const handleClose = () => {
    setPurchasedPropertyIds(new Set()); // Reset purchased list
    setSelectedPropertyId(null); // Reset selected property
    setIsMinimized(false); // Reset minimized state
    setModalMinimized('land', false); // Clear from global state
    onClose();
  };

  const handlePropertySelect = (propertyId: string) => {
    setSelectedPropertyId(propertyId);
  };

  // Get the selected property for preview
  const selectedProperty = selectedPropertyId 
    ? options.find(p => p.id === selectedPropertyId)
    : null;

  // If all properties have been purchased, show completion message
  if (availableProperties.length === 0 && purchasedPropertyIds.size > 0) {
    return (
      <WarningModal
        isOpen={true}
        onClose={handleClose}
        severity="info"
        title="All Properties Purchased!"
        message={`You've purchased all ${purchasedPropertyIds.size} propert${purchasedPropertyIds.size !== 1 ? 'ies' : 'y'} from this search.`}
        actions={[
          {
            label: 'Close',
            onClick: handleClose,
            variant: 'default'
          }
        ]}
      />
    );
  }

  // If minimized, don't render the modal (will be handled by restore button in GlobalSearchResultsDisplay)
  if (isMinimized) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <DialogContent overlayClassName="lg:bg-black/50" onPointerDownOutside={(event) => event.preventDefault()} aria-describedby={undefined} className="bg-gray-900 rounded-lg shadow-lg w-full max-w-6xl short-screen-form overflow-hidden flex flex-col scrollbar-styled w-[calc(100%-1rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1rem)] lg:max-h-[90vh] min-w-0 gap-0 p-0 [&>button]:text-gray-200">
        {/* Header */}
        <div className="flex justify-between items-start shrink-0 gap-3 p-4 pr-16 sm:p-6 sm:pr-16 border-b border-gray-700">
          <div>
            <DialogTitle className="text-xl sm:text-2xl font-bold text-white">Land Search Results</DialogTitle>
            <p className="text-sm text-gray-400 mt-1">
              {availableProperties.length} propert{availableProperties.length !== 1 ? 'ies' : 'y'} available
              {purchasedPropertyIds.size > 0 && ` (${purchasedPropertyIds.size} already purchased)`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleMinimize}
              aria-label="Minimize results"
              className="inline-flex max-lg:min-h-11 max-lg:min-w-11 items-center justify-center text-gray-400 hover:text-white rounded transition-colors"
              title="Minimize"
            >
              <Minimize2 className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Two Column Layout */}
        <div className="min-h-0 flex-1 flex flex-col overflow-y-auto overscroll-contain md:flex-row md:overflow-hidden">
          {/* Left Column - Property List */}
          <div className="w-full max-h-60 shrink-0 border-b border-gray-700 overflow-y-auto scrollbar-styled md:max-h-none md:w-1/2 md:shrink md:border-b-0 md:border-r">
            <div className="p-4">
              <h3 className="text-lg font-semibold text-white mb-4">Available Properties</h3>
              <div className="space-y-3">
                {availableProperties.map((property, index) => {
                  const isSelected = selectedPropertyId === property.id;
                  const canAfford = (gameState.money || 0) >= property.totalPrice;
                  
                  return (
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      key={property.id || index} 
                      className={`block w-full min-w-0 text-left break-words p-4 rounded-lg border cursor-pointer transition-colors ${
                        isSelected 
                          ? 'bg-blue-600 border-blue-500' 
                          : 'bg-gray-800 border-gray-700 hover:bg-gray-750'
                      } ${!canAfford ? 'opacity-60' : ''}`}
                      onClick={() => handlePropertySelect(property.id)}
                    >
                      <div className="flex items-start gap-3">
                        <span className={`${getFlagIcon(property.country)} text-lg mt-1`}></span>
                        <div className="min-w-0 flex-1">
                          <div className="min-w-0 break-words font-medium text-white text-sm">{property.name}</div>
                          <div className="text-xs text-gray-400 mb-2">{property.region}, {property.country}</div>

                          {/* Old-style compact details: Size / Price per ha / Total price */}
                          <div className="grid grid-cols-2 gap-y-1 text-xs">
                            <div className="text-gray-400">Size:</div>
                            <div className="text-white">{formatNumber(property.hectares, { smartDecimals: true })} ha</div>

                            <div className="text-gray-400">Price/ha:</div>
                            <div className="text-white">{formatNumber(property.landValue, { currency: true })}/ha</div>

                            <div className="text-gray-400">Total Price:</div>
                            <div className={`${canAfford ? 'text-green-400' : 'text-red-400'} font-medium`}>{formatNumber(property.totalPrice, { currency: true })}</div>
                          </div>

                          {property.soil.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {property.soil.slice(0, 3).map(soil => (
                                <span key={soil} className="text-xs bg-gray-700 text-gray-300 px-1 py-0.5 rounded">
                                  {soil}
                                </span>
                              ))}
                              {property.soil.length > 3 && (
                                <span className="text-xs text-gray-500">+{property.soil.length - 3} more</span>
                              )}
                            </div>
                          )}

                          {!canAfford && (
                            <div className="text-[10px] text-red-400 mt-1">Insufficient funds</div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column - Property Preview */}
          <div className="min-w-0 break-words w-full shrink-0 scrollbar-styled md:w-1/2 md:shrink md:overflow-y-auto">
            {selectedProperty ? (
              <div className="p-4 sm:p-6">
                <h3 className="text-lg font-semibold text-white mb-6">Property Preview</h3>
                
                <div className="space-y-6">
                  {/* Basic Information */}
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-sm font-medium text-white mb-4">Property Information</h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Name:</span>
                        <div className="flex items-center gap-2">
                          <span className={`${getFlagIcon(selectedProperty.country)} text-base`}></span>
                          <span className="text-white font-medium">{selectedProperty.name}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Location:</span>
                        <span className="text-white">{selectedProperty.region}, {selectedProperty.country}</span>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Size:</span>
                        <span className="text-white">{selectedProperty.hectares} hectares</span>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Land Value:</span>
                        <span className="text-white">{formatNumber(selectedProperty.landValue, { currency: true })} per hectare</span>
                      </div>
                    </div>
                  </div>

                  {/* Environmental Characteristics */}
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-sm font-medium text-white mb-4">Environmental Characteristics</h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Altitude:</span>
                        <div className="flex items-center gap-2">
                          <span className="text-white">{selectedProperty.altitude}m</span>
                          {(() => {
                            const colors = getBadgeColorClasses(selectedProperty.altitudeRating);
                            return (
                              <Badge 
                                variant="secondary" 
                                className={`text-xs px-2 py-0.5 ${colors.text} ${colors.bg}`}
                              >
                                {formatNumber(selectedProperty.altitudeRating * 100, { smartDecimals: true })}%
                              </Badge>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-between md:flex-nowrap md:gap-0">
                        <span className="text-gray-400">Aspect:</span>
                        <div className="flex items-center gap-2">
                          <span className="text-white">{selectedProperty.aspect}</span>
                          {(() => {
                            const colors = getBadgeColorClasses(selectedProperty.aspectRating);
                            return (
                              <Badge 
                                variant="secondary" 
                                className={`text-xs px-2 py-0.5 ${colors.text} ${colors.bg}`}
                              >
                                {formatNumber(selectedProperty.aspectRating * 100, { smartDecimals: true })}%
                              </Badge>
                            );
                          })()}
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-400 block mb-2">Soil Types:</span>
                        <div className="flex flex-wrap gap-1">
                          {selectedProperty.soil.map(soil => (
                            <Badge key={soil} variant="secondary" className="text-xs bg-gray-600 text-white">
                              {soil}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Purchase Information (acts as purchase button) */}
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-sm font-medium text-white mb-4">Purchase Information</h4>
                    {(() => {
                      const canAfford = (gameState.money || 0) >= selectedProperty.totalPrice;
                      const capacityReason = getCapacityConstraintReason({ propertyHectares: selectedProperty.hectares, capacity: vineyardCapacity });
                      const fitsCapacity = capacityReason === null;
                      const purchaseHint = !fitsCapacity
                        ? capacityReason
                        : ((gameState.money || 0) < selectedProperty.totalPrice
                          ? `Need ${formatNumber(selectedProperty.totalPrice - (gameState.money || 0), { currency: true })} more to buy this property.`
                          : null);
                      return (
                        <UnifiedTooltip
                          title={purchaseHint ? 'Purchase Locked' : undefined}
                          content={purchaseHint}
                        >
                          <div>
                            <button
                              className={`w-full rounded-lg p-4 text-center transition-colors ${
                                canAfford && fitsCapacity
                                  ? 'bg-green-600 hover:bg-green-700 text-white'
                                  : 'bg-gray-600 text-gray-300 cursor-not-allowed'
                              }`}
                              onClick={() => canAfford && fitsCapacity && handlePurchase(selectedProperty)}
                              disabled={!canAfford || !fitsCapacity}
                              aria-disabled={!canAfford || !fitsCapacity}
                            >
                              <div className="text-3xl font-bold">
                                {formatNumber(selectedProperty.totalPrice, { currency: true })}
                              </div>
                              <div className={`text-sm mt-2 ${canAfford ? 'text-green-100' : 'text-gray-200'}`}>
                                Total purchase price for {selectedProperty.hectares} hectares
                              </div>
                              <div className={`text-xs mt-1 ${canAfford ? 'text-green-200' : 'text-gray-300'}`}>
                                {formatNumber(selectedProperty.landValue, { currency: true })} per hectare
                              </div>
                              {!fitsCapacity && (
                                <div className="text-xs mt-2 text-amber-200">
                                  {capacityReason}
                                </div>
                              )}
                            </button>
                          </div>
                        </UnifiedTooltip>
                      );
                    })()}
                  </div>

                  {/* Insufficient funds note */}
                  {(gameState.money || 0) < selectedProperty.totalPrice && (
                    <div className="pt-2">
                      <p className="text-xs text-red-400 text-center">
                        Need {formatNumber(selectedProperty.totalPrice - (gameState.money || 0), { currency: true })} more
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 flex items-center justify-center h-full">
                <div className="text-center text-gray-400">
                  <div className="text-lg mb-2">Select a property</div>
                  <div className="text-sm">Choose a property from the list to view details</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center p-4 sm:p-6 border-t max-lg:[&_button]:min-h-11 border-gray-700">
          <div className="text-sm text-gray-400">
            <span className="font-medium text-white">{availableProperties.length}</span> propert{availableProperties.length !== 1 ? 'ies' : 'y'} remaining
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleMinimize}
              className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600 flex items-center gap-2"
            >
              <Minimize2 className="h-4 w-4" />
              Minimize
            </Button>
            <Button
              variant="outline"
              onClick={handleClose}
              className="bg-gray-700 text-white hover:bg-gray-600 border-gray-600"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
