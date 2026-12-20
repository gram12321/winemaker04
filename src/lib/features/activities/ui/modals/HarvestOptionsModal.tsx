import React, { useState, useMemo, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Vineyard, NotificationCategory } from '@/lib/types/types';
import { getGameState } from '@/lib/services';
import { activitiesFeature } from '@/lib/features/activities';
import { WorkCategory } from '@/lib/types/types';
import type { WorkFactor } from '../../services/workcalculators/workCalculator';
import { calculateHarvestWork } from '../../services/workcalculators/harvestingWorkCalculator';
import ActivityOptionsModal, { type ActivityOptionField, type ActivityWorkEstimate } from '../activityOptionsModal';
import { WeatherOperationStatusNotice } from '@/components/ui/components/WeatherOperationStatusNotice';
import { notificationService } from '@/lib/services';
import { formatNumber } from '@/lib/utils';
import { DialogProps } from '@/lib/types/UItypes';
import { previewFeatureRisks } from '@/lib/services';
import { getFeatureConfig } from '@/lib/services/wine/features/constants/commonFeaturesUtil';
import { createWeatherWeekContext, resolveWeatherOperationImpact } from '@/lib/features/weather';
import { createStorageAllocationPlan, getAvailableStorageVessels, getStoragePlanCapacityLitres, initializeHarvestVolumeLitres, releaseStorageAllocationPlan } from '@/lib/services/wine/winery/storageVesselAllocationService';
import type { StorageVessel } from '@/lib/types/storageVessels';
import { findCompatibleWineBatch } from '@/lib/services/wine/winery/inventoryService';
import type { WineBatch } from '@/lib/types/types';

/**
 * Harvest Options Modal
 * Modal for configuring harvest options and starting harvest activities
 */

interface HarvestOptionsModalProps extends DialogProps {
  vineyard: Vineyard | null;
}

export const HarvestOptionsModal: React.FC<HarvestOptionsModalProps> = ({ 
  isOpen, 
  vineyard, 
  onClose
}) => {
  // State initialization
  const [availableVessels, setAvailableVessels] = useState<StorageVessel[]>([]);
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(null);
  const [compatibleBatch, setCompatibleBatch] = useState<WineBatch | null>(null);
  const [compatiblePlanCapacityLitres, setCompatiblePlanCapacityLitres] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    void getAvailableStorageVessels().then(setAvailableVessels).catch(() => setAvailableVessels([]));
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !vineyard?.grape) {
      setCompatibleBatch(null);
      return;
    }
    const year = getGameState().currentYear ?? 2026;
    void findCompatibleWineBatch(vineyard.id, vineyard.grape, year).then(setCompatibleBatch).catch(() => setCompatibleBatch(null));
  }, [isOpen, vineyard]);

  const fields: ActivityOptionField[] = [];

  // Work calculation
  const harvestCalculation = useMemo((): { 
    workEstimate: ActivityWorkEstimate; 
    workFactors: WorkFactor[];
    expectedYield: number;
  } | null => {
    if (!vineyard || !vineyard.grape) return null;
    
    const { totalWork, expectedYield, factors } = calculateHarvestWork(vineyard);
    return { workEstimate: { totalWork }, workFactors: factors, expectedYield };
  }, [vineyard]);

  useEffect(() => {
    if (!isOpen || !compatibleBatch?.storagePlanId || !harvestCalculation) {
      setCompatiblePlanCapacityLitres(0);
      return;
    }
    void getStoragePlanCapacityLitres(compatibleBatch.storagePlanId)
      .then(setCompatiblePlanCapacityLitres)
      .catch(() => setCompatiblePlanCapacityLitres(0));
  }, [compatibleBatch, harvestCalculation, isOpen]);

  const weatherImpact = useMemo(() => {
    if (!vineyard) return null;
    const gameState = getGameState();
    const season = gameState.season ?? 'Spring';
    return resolveWeatherOperationImpact({
      weather: createWeatherWeekContext(gameState),
      operation: 'harvesting',
      season,
    });
  }, [vineyard, isOpen]);

  // Event handlers
  const handleSubmit = async () => {
    if (!vineyard || !harvestCalculation) return;
    const selectedVessel = availableVessels.find((vessel) => vessel.id === selectedVesselId);
    const selectedCapacity = selectedVessel?.capacityLitres ?? 0;
    const continuingBatch = compatibleBatch?.storagePlanId && !selectedVessel ? compatibleBatch : null;
    const remainingYield = continuingBatch ? Math.max(0, harvestCalculation.expectedYield - continuingBatch.quantity) : harvestCalculation.expectedYield;
    if (remainingYield <= 0 || (!continuingBatch && selectedCapacity <= 0)) return;

    const activityId = uuidv4();
    const harvestBaseline = continuingBatch?.quantity ?? 0;
    const initialParams = { grape: vineyard.grape, harvestBaseline, harvestedSoFar: harvestBaseline, targetName: vineyard.name, outputBatchId: continuingBatch?.id ?? uuidv4(), storageVesselId: continuingBatch ? undefined : selectedVessel?.id };
    const creation = await activitiesFeature.lifecycle.createWithResult({
      id: activityId,
      category: WorkCategory.HARVESTING,
      title: `Harvesting ${vineyard.name}`,
      totalWork: Math.max(0.1, harvestCalculation.workEstimate.totalWork * remainingYield / Math.max(0.1, harvestCalculation.expectedYield)),
      activityDetails: `Remaining yield: ${formatNumber(remainingYield, { smartDecimals: true })} kg`,
      targetId: vineyard.id,
      params: initialParams,
      isCancellable: true,
      initialStatus: 'paused',
    });
    
    if (!creation.activityId) {
      await notificationService.addMessage(
        creation.reason || 'Failed to create harvesting activity.',
        'harvestOptionsModal.handleStartHarvest',
        creation.reason ? 'Harvest Unavailable' : 'Harvest Error',
        NotificationCategory.SYSTEM
      );
      return;
    }

    const storagePlan = continuingBatch
      ? { planId: continuingBatch.storagePlanId! }
      : await createStorageAllocationPlan({ requiredLitres: selectedCapacity, vesselId: selectedVessel!.id, activityId: creation.activityId });
    if (!storagePlan.planId || !(await activitiesFeature.lifecycle.activate(creation.activityId, { ...initialParams, storagePlanId: storagePlan.planId }))) {
      if (storagePlan.planId && !continuingBatch) await releaseStorageAllocationPlan(storagePlan.planId);
      await activitiesFeature.lifecycle.cancel(creation.activityId);
      await notificationService.addMessage(storagePlan.error || 'Could not reserve Storage Vessel capacity.', 'harvestOptionsModal.storage', 'Storage Capacity', NotificationCategory.SYSTEM);
    }
    
    onClose();
  };

  // Validation
  const canSubmit = () => {
    if (!vineyard || !vineyard.grape) return false;
    if (vineyard.status !== 'Growing') return false;
    if (!weatherImpact?.allowed) return false;
    if (!harvestCalculation) return false;
    const selectedCapacity = availableVessels.find((vessel) => vessel.id === selectedVesselId)?.capacityLitres ?? 0;
    if (!compatibleBatch?.storagePlanId) return selectedCapacity > 0;
    return remainingYield > 0 && (additionalRequiredLitres <= 0 || selectedCapacity > 0);
  };

  const remainingYield = harvestCalculation ? Math.max(0, harvestCalculation.expectedYield - (compatibleBatch?.quantity ?? 0)) : 0;
  const remainingRequiredLitres = remainingYield > 0 ? initializeHarvestVolumeLitres(remainingYield) : 0;
  const existingUnusedCapacity = Math.max(0, compatiblePlanCapacityLitres - (compatibleBatch?.volumeLitres ?? 0));
  const additionalRequiredLitres = compatibleBatch ? Math.max(0, remainingRequiredLitres - existingUnusedCapacity) : remainingRequiredLitres;
  const selectedCapacity = availableVessels.find((vessel) => vessel.id === selectedVesselId)?.capacityLitres ?? 0;
  const displayedWorkEstimate = harvestCalculation
    ? { totalWork: harvestCalculation.workEstimate.totalWork * remainingYield / Math.max(0.1, harvestCalculation.expectedYield) }
    : { totalWork: 0 };

  // Organized warning message for consolidated display
  const organizedWarnings = useMemo(() => {
    if (!isOpen || !vineyard || !vineyard.grape) return null;

    const ripenessPercent = (vineyard.ripeness || 0) * 100;
    const riskMessages: string[] = [];

    // Low yield warning
    if (ripenessPercent < 30) {
      riskMessages.push(`⚠️ Low ripeness (${formatNumber(ripenessPercent, { smartDecimals: true })}%) - harvest will yield very little.`);
    }

    // Check all harvest features
    const harvestFeatures = previewFeatureRisks(undefined, 'harvest', vineyard);
    for (const feature of harvestFeatures) {
      const riskPercent = formatNumber(feature.newRisk * 100, { smartDecimals: true });
      riskMessages.push(`📊 ${riskPercent}% chance of ${feature.featureName} (${feature.description || ''})`);

      // Pull tips from feature config
      const config = getFeatureConfig(feature.featureId);
      if (config?.tips) {
        const harvestTips = config.tips.filter(tip => tip.triggerEvent === 'harvest');
        harvestTips.forEach(tip => riskMessages.push(tip.message));
      }
    }

    return riskMessages.length > 0 ? riskMessages : null;
  }, [isOpen, vineyard]);

  // Early returns
  if (!vineyard) return null;
  if (!isOpen) return null;

  // Render
  return (
    <ActivityOptionsModal
        onClose={onClose}
        title={`Harvest Vineyard: ${vineyard.name}`}
        subtitle={`Configure harvesting options for this ${vineyard.hectares} hectare vineyard. Expected yield: ${harvestCalculation ? formatNumber(harvestCalculation.expectedYield, { decimals: 0 }) : 0} kg.`}
        category={WorkCategory.HARVESTING}
        fields={fields}
        workEstimate={displayedWorkEstimate}
        workFactors={harvestCalculation?.workFactors}
        onSubmit={handleSubmit}
        submitLabel="Start Harvesting Activity"
        canSubmit={canSubmit}
        disabledMessage={
          weatherImpact && !weatherImpact.allowed
            ? weatherImpact.reason
            : vineyard.status !== 'Growing' || !vineyard.grape
              ? 'Cannot harvest: the vineyard must be Growing and have planted grapes.'
              : selectedCapacity <= 0 && !compatibleBatch
                ? 'Select one available Storage Vessel before harvesting.'
                : 'Harvesting is unavailable with the current selection.'
        }
        options={{}}
        onOptionsChange={() => undefined}
      >
        {weatherImpact && <WeatherOperationStatusNotice operation="harvesting" impact={weatherImpact} />}
        <div className="bg-gray-50 p-4 rounded mb-4">
          <h4 className="font-medium text-gray-700 mb-2">Cellar Vessels</h4>
          <div className="text-sm text-gray-600">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-1 lg:flex-nowrap lg:gap-0">
              <span>Expected Yield:</span>
              <span className="font-medium text-green-600">
                {harvestCalculation ? formatNumber(harvestCalculation.expectedYield, { decimals: 0 }) : 0} kg
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-1 lg:flex-nowrap lg:gap-0">
              <span>Selected Storage:</span>
              <span className={additionalRequiredLitres <= 0 || selectedCapacity >= additionalRequiredLitres ? 'text-green-600' : selectedCapacity <= 0 ? 'text-red-600' : 'text-amber-600'}>{selectedCapacity.toLocaleString()} L / {additionalRequiredLitres.toLocaleString()} L additional</span>
            </div>
            {selectedCapacity > 0 && selectedCapacity < additionalRequiredLitres && <div className="mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">This vessel holds {selectedCapacity.toLocaleString()} L. Harvesting pauses when it fills; select another vessel to continue as a new batch.</div>}
            {compatibleBatch && <div className="mt-2 rounded border border-cyan-200 bg-cyan-50 p-2 text-xs text-cyan-900">Leave vessel selection empty to continue the existing {compatibleBatch.grape} batch. Select a vessel to start a separate batch.</div>}
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {availableVessels.length === 0 && <div className="text-sm text-red-600 sm:col-span-2">Buy a Cellar Vessel before harvesting.</div>}
              {availableVessels.map((vessel) => (
                <label key={vessel.id} className="flex max-lg:min-h-11 cursor-pointer items-center gap-2 rounded border border-gray-200 bg-white p-3 lg:p-2 text-sm">
                  <input type="radio" name="harvest-vessel" checked={selectedVesselId === vessel.id} onChange={() => setSelectedVesselId(vessel.id)} />
                  <span>{vessel.capacityLitres.toLocaleString()} L {vessel.material} {vessel.vesselType.replace('_', ' ')}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-500">One harvest batch occupies one vessel. A new vessel starts a new batch.</p>
          </div>
        </div>

        {/* Organized Risk Warnings */}
        {organizedWarnings && organizedWarnings.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
            <h4 className="font-semibold text-amber-900 mb-3 flex items-center gap-2">
              <span>⚠️</span>
              <span>Harvest Warnings & Information</span>
            </h4>
            <div className="text-xs text-amber-800 space-y-2">
              {organizedWarnings.map((warning, index) => (
                <div key={index} className="mb-1">
                  {warning}
                </div>
              ))}
            </div>
          </div>
        )}
    </ActivityOptionsModal>
  );
};

export default HarvestOptionsModal;
