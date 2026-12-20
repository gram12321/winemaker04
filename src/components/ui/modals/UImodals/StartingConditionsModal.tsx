// Starting Conditions Modal
// Allows users to select their starting country and preview starting conditions

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../shadCN/dialog';
import { Button } from '../../shadCN/button';
import { StartingCountry, STARTING_CONDITIONS, getStartingCountries } from '@/lib/constants/startingConditions';
import { SPECIALIZED_ROLES } from '@/lib/constants/staffConstants';
import { companyFeature, type ApplyStartingConditionsResult, type VineyardPreview } from '@/lib/features/company';
import { formatNumber, getFlagIcon, StoryPortrait } from '@/lib/utils';
import { calculateLandValue, calculateAdjustedLandValue } from '@/lib/services/vineyard/vineyardValueCalc';
import type { Aspect } from '@/lib/types/types';
import { userFeature } from '@/lib/features/user';

type MentorWelcomeData = {
  mentorName: string | null;
  mentorMessage: string;
  mentorImage: string | null | undefined;
};

interface StartingConditionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: string;
  companyName: string;
  onComplete: (startingMoney?: number) => void;
  onMentorReady?: (welcome: MentorWelcomeData) => void;
}

export const StartingConditionsModal: React.FC<StartingConditionsModalProps> = ({
  isOpen,
  onClose,
  companyId,
  companyName,
  onComplete,
  onMentorReady
}) => {
  const [selectedCountry, setSelectedCountry] = useState<StartingCountry>('France');
  const [vineyardPreviews, setVineyardPreviews] = useState<Record<StartingCountry, VineyardPreview | null>>({} as Record<StartingCountry, VineyardPreview | null>);
  const [isApplying, setIsApplying] = useState(false);
  const [playerBalance, setPlayerBalance] = useState<number>(0);
  const [isFirstCompany, setIsFirstCompany] = useState<boolean>(true);
  
  const selectedCondition = STARTING_CONDITIONS[selectedCountry];
  
  // Load player balance and check if first company
  useEffect(() => {
    const loadPlayerData = async () => {
      try {
        const company = await companyFeature.records.get(companyId);
        if (company?.ownerId) {
          const balance = await userFeature.wallet.getBalance(company.ownerId);
          setPlayerBalance(balance);
          
          // Check if this is the first company
          // Get all companies for this user, excluding the current one
          const userCompanies = await companyFeature.records.listForOwner(company.ownerId);
          const otherCompanies = userCompanies.filter(c => c.id !== companyId);
          const isFirst = otherCompanies.length === 0;
          setIsFirstCompany(isFirst);
        } else {
          // No userId means anonymous company - always first company behavior
          setIsFirstCompany(true);
          setPlayerBalance(0);
        }
      } catch (error) {
        console.error('Error loading player data:', error);
        // Default to first company on error
        setIsFirstCompany(true);
      }
    };
    
    if (isOpen) {
      loadPlayerData();
    }
  }, [isOpen, companyId, selectedCondition.startingMoney]);

  // Generate preview once per country when modal opens
  useEffect(() => {
    if (!isOpen) {
      // Reset previews when modal closes
      setVineyardPreviews({} as Record<StartingCountry, VineyardPreview | null>);
      return;
    }
    
    // Generate previews for all countries when modal opens (only once)
    const countries = getStartingCountries();
    const newPreviews: Record<StartingCountry, VineyardPreview | null> = {} as Record<StartingCountry, VineyardPreview | null>;
    
    countries.forEach((country) => {
      const condition = STARTING_CONDITIONS[country];
      if (condition) {
        newPreviews[country] = companyFeature.setup.generateVineyardPreview(condition);
      }
    });
    
    setVineyardPreviews(newPreviews);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]); // Only regenerate when modal opens/closes
  
  // Get the preview for the currently selected country
  const vineyardPreview = vineyardPreviews[selectedCountry] || null;
  
  // Calculate vineyard value as part of player contribution
  // This calculation must match exactly what applyStartingConditions uses
  const estimatedVineyardValue = vineyardPreview ? (() => {
    const previewAspect = (vineyardPreview.aspect as Aspect) || 'South';
    const landValuePerHectare = calculateLandValue(
      vineyardPreview.country,
      vineyardPreview.region,
      vineyardPreview.altitude,
      previewAspect
    );
    
    // If vineyard is planted, use adjusted land value (must match service calculation)
    if (selectedCondition.startingUnlockedGrape) {
      const adjustedValuePerHectare = calculateAdjustedLandValue(
        vineyardPreview.country,
        vineyardPreview.region,
        vineyardPreview.altitude,
        previewAspect,
        {
          grape: selectedCondition.startingUnlockedGrape,
          vineAge: selectedCondition.startingVineyard.startingVineAge,
          vineyardPrestige: 0,
          soil: vineyardPreview.soil
        }
      );
      return Math.round(adjustedValuePerHectare * vineyardPreview.hectares);
    }
    
    return Math.round(landValuePerHectare * vineyardPreview.hectares);
  })() : 0;
  
  // Calculate derived values (after selectedCondition is defined)
  const familyContribution = estimatedVineyardValue;
  const playerCashContribution = isFirstCompany
    ? companyFeature.setup.firstCompanyPlayerCashContribution
    : selectedCondition.startingMoney;
  const canAffordContribution = isFirstCompany || (playerBalance >= playerCashContribution);
  const loanPrincipal = selectedCondition.startingLoan?.principal ?? 0;
  const liquidStartingCapital = playerCashContribution + loanPrincipal;
  const totalStartingAssets = liquidStartingCapital + familyContribution;
  
  const modalTitle = companyName
    ? `Select Starting Conditions for ${companyName}`
    : 'Select Starting Conditions';

  const modalDescription = companyName
    ? `Choose where ${companyName} begins its journey. Each location offers unique resources and challenges.`
    : 'Choose where to start your winery. Each location offers a unique beginning with different resources and challenges.';

  const handleClose = () => {
    onClose();
  };

  const handleConfirm = async () => {
    if (!vineyardPreview) return;
    
    // Validate player contribution for subsequent companies
    if (!isFirstCompany) {
      if (!canAffordContribution) {
        alert(`Insufficient balance. You have ${formatNumber(playerBalance, { currency: true })} but need ${formatNumber(playerCashContribution, { currency: true })} in cash for this company.`);
        return;
      }
    }
    
    setIsApplying(true);
    try {
      const result: ApplyStartingConditionsResult = await companyFeature.setup.applyStartingConditions(
        companyId,
        selectedCountry,
        vineyardPreview
      );
      
      if (result.success) {
        const appliedStartingMoney = result.startingMoney ?? selectedCondition.startingMoney;
        if (result.mentorMessage) {
          const condition = STARTING_CONDITIONS[selectedCountry];
          onMentorReady?.({
            mentorMessage: result.mentorMessage,
            mentorName: result.mentorName ?? condition.mentorName ?? condition.name,
            mentorImage: result.mentorImage ?? condition.mentorImage ?? null
          });
        }
        onComplete(appliedStartingMoney);
      } else {
        alert(result.error || 'Failed to apply starting conditions. Please try again.');
      }
    } catch (error) {
      console.error('Error applying starting conditions:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setIsApplying(false);
    }
  };
  
  const countries = getStartingCountries();
  
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-7xl gap-0 p-0 lg:flex lg:flex-col lg:overflow-hidden lg:gap-4 [&>button]:text-white">
        <DialogHeader className="bg-wine p-3 text-left text-white max-lg:pr-12 lg:px-6 lg:py-4 lg:pr-12 [overflow-wrap:anywhere]">
          <DialogTitle className="text-lg font-semibold lg:text-2xl">{modalTitle}</DialogTitle>
          <DialogDescription className="text-sm text-white/80">{modalDescription}</DialogDescription>
        </DialogHeader>

        <div className="min-w-0 p-3 [overflow-wrap:anywhere] sm:p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto scrollbar-styled">
          <div className="grid grid-cols-1 gap-4 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
            {/* Country Selection */}
            <div className="space-y-3">
              <h3 className="font-semibold text-sm text-gray-700 uppercase">Select Country</h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 lg:max-h-[380px] lg:overflow-y-auto lg:pr-2 scrollbar-styled">
                {countries.map((country) => {
                  const condition = STARTING_CONDITIONS[country];
                  const isSelected = selectedCountry === country;

                  return (
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      key={country}
                      className={`
                        rounded-lg border-2 p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-wine
                        ${isSelected
                          ? 'border-wine bg-wine/10'
                          : 'border-gray-200 hover:border-wine/50 hover:bg-gray-50'
                        }
                      `}
                      onClick={() => setSelectedCountry(country)}
                    >
                      <span className="flex items-center gap-2 mb-1">
                        <span className={getFlagIcon(country)}></span>
                        <span className="font-semibold">{condition.name}</span>
                      </span>
                      <span className="block text-xs text-gray-600">{condition.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Details Panel */}
            <div className="space-y-4">
              <div className="bg-white rounded-lg border p-4 space-y-3">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2 text-lg">
                  <span className={getFlagIcon(selectedCountry)}></span>
                  {selectedCondition.name} Details
                </h3>
                
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Starting Capital:</span>
                    <span className="font-semibold text-green-600">
                      {formatNumber(liquidStartingCapital, { currency: true })}
                    </span>
                  </div>

                  {selectedCondition.startingLoan && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Starting Loan:</span>
                      <span className="font-semibold text-right text-red-600">
                        {formatNumber(selectedCondition.startingLoan.principal, { currency: true })} ·{' '}
                        {selectedCondition.startingLoan.durationSeasons} seasons
                      </span>
                    </div>
                  )}

                  {selectedCondition.startingPrestige && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Starting Prestige:</span>
                      <span className="font-semibold text-right text-purple-600">
                        +{formatNumber(selectedCondition.startingPrestige.amount, { decimals: 0 })} pts
                      </span>
                    </div>
                  )}

                  {selectedCondition.startingUnlockedGrape && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Starting Grape:</span>
                      <span className="font-semibold text-right text-green-600">
                        {selectedCondition.startingUnlockedGrape}
                      </span>
                    </div>
                  )}
                  
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-semibold text-right">
                      {selectedCondition.startingVineyard.region}, {selectedCondition.name}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Starting Staff:</span>
                    <span className="font-semibold">{selectedCondition.staff.length} members</span>
                  </div>
                </div>
                
                {/* Staff List */}
                <div className="pt-3 border-t border-gray-200">
                  <h4 className="text-xs font-semibold text-gray-700 uppercase mb-2">Family Members</h4>
                  <div className="space-y-1">
                    {selectedCondition.staff.map((member, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <span className="text-gray-700">
                          {member.firstName} {member.lastName}
                        </span>
                        <span className="text-gray-500 text-right">
                          {member.specializedRoles.map(role => `${SPECIALIZED_ROLES[role].title} — ${SPECIALIZED_ROLES[role].description}`).join('; ') || 'General Worker'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Starting Capital Section */}
              <div className="bg-blue-50 rounded-lg p-4 space-y-4 border border-blue-200">
                <h3 className="font-semibold text-blue-900">Starting Capital</h3>

                {!isFirstCompany && (
                  <div className="bg-white rounded-md p-3 border border-blue-300">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-700 font-semibold">Your Balance:</span>
                      <span className={`font-semibold ${canAffordContribution ? 'text-green-600' : 'text-red-600'}`}>
                        {formatNumber(playerBalance, { currency: true })}
                      </span>
                    </div>
                    {!canAffordContribution && (
                      <div className="text-xs text-red-600 mt-1">
                        Insufficient balance for required starting cash.
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-700">Player Cash Contribution:</span>
                    <span className={`font-semibold ${canAffordContribution ? 'text-green-600' : 'text-red-600'}`}>
                      {formatNumber(playerCashContribution, { currency: true })}
                    </span>
                  </div>

                  {vineyardPreview && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-700">Starting Vineyard Value:</span>
                      <span className="font-semibold text-amber-600">
                        {formatNumber(familyContribution, { currency: true })}
                      </span>
                    </div>
                  )}

                  {selectedCondition.startingLoan && (
                    <div className="flex justify-between items-center">
                      <span className="text-gray-700">Starting Loan Proceeds:</span>
                      <span className="font-semibold text-blue-600">
                        {formatNumber(loanPrincipal, { currency: true })}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-blue-200 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-700">Liquid Starting Capital:</span>
                      <span className="font-semibold text-gray-900">
                        {formatNumber(liquidStartingCapital, { currency: true })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-700">Total Starting Assets:</span>
                      <span className="font-semibold text-gray-900">
                        {formatNumber(totalStartingAssets, { currency: true })}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-blue-800/80">
                  Outside investors and ownership splits are disabled on this branch.
                </p>
              </div>

              {vineyardPreview && (
                <div className="bg-green-50 rounded-lg p-4 space-y-3 border border-green-200">
                  <h3 className="font-semibold text-green-900">Starting Vineyard Preview</h3>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Name:</span>
                      <span className="font-semibold">{vineyardPreview.name}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Size:</span>
                      <span className="font-semibold">{vineyardPreview.hectares} hectares</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Soil:</span>
                      <span className="font-semibold">{vineyardPreview.soil.join(', ')}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Altitude:</span>
                      <span className="font-semibold">{vineyardPreview.altitude}m</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Aspect:</span>
                      <span className="font-semibold">{vineyardPreview.aspect}</span>
                    </div>

                    {selectedCondition.startingUnlockedGrape && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Grape Variety:</span>
                          <span className="font-semibold text-green-600">
                            {selectedCondition.startingUnlockedGrape}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Vine Age:</span>
                          <span className="font-semibold">
                            {selectedCondition.startingVineyard.startingVineAge} years
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-gray-600 italic">
                    {selectedCondition.startingUnlockedGrape
                      ? `This vineyard comes with ${selectedCondition.startingUnlockedGrape} vines that are ${selectedCondition.startingVineyard.startingVineAge} years old. You can purchase additional land later.`
                      : 'This vineyard will be granted to you when you start. You can purchase additional land later.'}
                  </p>
                </div>
              )}
            </div>

            {/* Portrait Column */}
            <div className="space-y-4">
              <div className="rounded-lg border overflow-hidden">
                <StoryPortrait
                  image={selectedCondition.familyPicture}
                  alt={`${selectedCondition.name} family`}
                  className="w-full h-[28rem]"
                  rounded={false}
                />
              </div>

              <div className="bg-white rounded-lg border p-4 text-sm text-gray-600">
                <h4 className="font-semibold text-gray-900 mb-2">Need to know</h4>
                <p>
                  Each family comes with its own starting capital, staff talents, and land profile. Take your time to explore the differences before committing to your legacy.
                </p>
                {selectedCondition.startingLoan && (
                  <p className="mt-2 text-gray-600">
                    You will also begin with a {selectedCondition.startingLoan.label ?? selectedCondition.startingLoan.lenderType.replace(/([A-Z])/g, ' $1').toLowerCase()} loan worth{' '}
                    {formatNumber(selectedCondition.startingLoan.principal, { currency: true })}, scheduled over{' '}
                    {selectedCondition.startingLoan.durationSeasons} seasons. Plan your cash flow accordingly from day one.
                  </p>
                )}
                {selectedCondition.startingPrestige && (
                  <p className="mt-2 text-gray-600">
                    A {selectedCondition.startingPrestige.description ?? 'prestige event'} grants{' '}
                    {formatNumber(selectedCondition.startingPrestige.amount, { decimals: 0 })} immediate prestige to honor the
                    company’s legacy.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t pt-4 max-lg:[&>button]:min-h-11">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isApplying}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isApplying}
              className="bg-wine hover:bg-wine-dark text-white"
            >
              {isApplying ? 'Starting...' : `Start in ${selectedCondition.name}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};


