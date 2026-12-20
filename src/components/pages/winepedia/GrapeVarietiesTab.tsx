import { useState, useEffect } from 'react';
import { GridCard, Button, UnifiedTooltip, tooltipStyles } from '@/components/ui';
import { generateDefaultCharacteristics } from '@/lib/services/wine/characteristics/defaultCharacteristics';
import { GRAPE_CONST } from '@/lib/constants/grapeConstants';
import { calculateGrapeDifficulty } from '@/lib/services';
import { GrapeInfoView } from '../../ui/modals/UImodals/winepediaGrapeInfoModal';
import { GrapeVariety } from '@/lib/types/types';
import { GrapeIcon } from '@/lib/utils/icons';
import { formatNumber, getColorClass, getGrapeDifficultyCategory, getGrapeDifficultyDescription } from '@/lib/utils';
import { researchUpgradeFeature } from '@/lib/features/researchUpgrade';

export function GrapeVarietiesTab() {
  const [selectedGrape, setSelectedGrape] = useState<GrapeVariety | null>(null);
  const [unlockedGrapes, setUnlockedGrapes] = useState<Set<string>>(new Set());

  // Load unlocked grapes on mount
  useEffect(() => {
    const loadUnlockedGrapes = async () => {
      const unlocked = await researchUpgradeFeature.unlocks.getUnlockedItems('grape');
      setUnlockedGrapes(new Set(unlocked));
    };
    loadUnlockedGrapes();
  }, []);

  const grapeVarieties = Object.values(GRAPE_CONST).map(grape => {
    const variety = grape.name as GrapeVariety;
    const difficulty = calculateGrapeDifficulty(variety);

    const difficultyCategory = getGrapeDifficultyCategory(difficulty.score);
    const difficultyDescription = getGrapeDifficultyDescription(difficulty.score);

    const isUnlocked = unlockedGrapes.has(variety);
    const requiredResearch = researchUpgradeFeature.unlocks.getRequiredResearch('grape', variety);
    
    return {
      name: variety,
      description: grape.description,
      characteristics: generateDefaultCharacteristics(variety),
      difficulty,
      difficultyCategory,
      difficultyDescription,
      isUnlocked,
      unlockResearchId: requiredResearch?.id || null
    };
  });

  return (
    <>
    {selectedGrape && <GrapeInfoView grapeName={selectedGrape} isOpen={true} onClose={() => setSelectedGrape(null)} />}
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {grapeVarieties.map((grape, index) => {
          const isLocked = !grape.isUnlocked;
          
          return (
            <GridCard
              key={index}
              icon={
                <GrapeIcon 
                  variety={grape.name} 
                  size="xl" 
                  className={`w-16 h-16 ${isLocked ? 'opacity-50 grayscale' : ''}`}
                />
              }
            title={grape.name}
            description={isLocked ? '🔒 Locked - Complete research to unlock' : undefined}
              onClick={() => setSelectedGrape(grape.name)}
              className={isLocked ? 'opacity-60 cursor-pointer' : ''}
            >
              <p className={`${isLocked ? 'text-gray-400' : 'text-gray-600'}`}>{grape.description}</p>
              {isLocked && (
                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                  <strong>Locked:</strong> Complete research project to unlock this grape variety.
                </div>
              )}
              <UnifiedTooltip
                title="Grape Difficulty"
                content={<div className={tooltipStyles.text}>{grape.difficultyDescription}</div>}
                side="top"
                sideOffset={6}
                variant="panel"
                density="compact"
              >
                <div className={`text-sm font-semibold mt-2 cursor-help inline-flex flex-wrap items-center gap-2 lg:flex-nowrap ${isLocked ? 'opacity-50' : ''}`}>
                  <span>Grape Difficulty:</span>
                  <span>{grape.difficultyCategory}</span>
                  <span className={getColorClass(grape.difficulty.score)}>
                    {formatNumber(grape.difficulty.score, { percent: true, percentIsDecimal: true, decimals: 0 })}
                  </span>
                </div>
              </UnifiedTooltip>
              <Button id={`grape-details-${grape.name}`} type="button" variant="outline" className={`max-lg:min-h-11 max-lg:h-auto w-full whitespace-normal lg:h-auto lg:w-auto lg:justify-start lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-sm lg:font-medium lg:shadow-none lg:hover:bg-transparent ${isLocked ? 'lg:text-gray-400' : 'lg:text-blue-600 lg:hover:text-blue-600'}`} onClick={(event) => { event.stopPropagation(); setSelectedGrape(grape.name); }}>
                <span className="lg:hidden">View {grape.name} details</span><span className="hidden lg:inline">Click to view details →</span>
              </Button>
            </GridCard>
          );
        })}
      </div>
    </div>
    </>
  );
}
