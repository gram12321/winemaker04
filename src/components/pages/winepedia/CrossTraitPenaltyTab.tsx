import { useState } from 'react';
import { StructureIndexBreakdown, CharacteristicSliderGrid } from '@/components/ui';
import { WineCharacteristics } from '@/lib/types/types';
import { useWineStructureIndex } from '@/hooks';
import { WineCharacteristicsDisplay } from '@/components/ui';
import { calculateMidpointCharacteristics, RESET_BUTTON_CLASSES } from '@/lib/utils';

export function CrossTraitPenaltyTab() {
  const [characteristics, setCharacteristics] = useState<WineCharacteristics>(calculateMidpointCharacteristics());

  const updateCharacteristic = (key: keyof WineCharacteristics, value: number) => {
    setCharacteristics(prev => ({ ...prev, [key]: value }));
  };

  const structureIndexResult = useWineStructureIndex(characteristics);

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-xl font-semibold">Cross-Trait Scaling (applied to TotalDistance)</h2>
        <p className="text-sm text-gray-600 mt-1">
          Characteristics affect each other's penalty severity. Good combinations provide synergy reductions.
        </p>
      </section>

      <section>
        <h3 className="text-lg font-medium">Interactive Penalty Scaling</h3>
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4 lg:flex-nowrap lg:gap-0">
          <p className="text-sm text-gray-600">
            Adjust characteristics to see penalty scaling effects.
          </p>
          <button
            onClick={() => setCharacteristics(calculateMidpointCharacteristics())}
            className={`${RESET_BUTTON_CLASSES} max-lg:min-h-11 whitespace-normal`}
          >
            Reset to Midpoints
          </button>
        </div>

        <CharacteristicSliderGrid
          characteristics={characteristics}
          onChange={(key, value) => updateCharacteristic(key as keyof WineCharacteristics, value)}
          className="space-y-3"
        />
      </section>

      <section>
        <h3 className="text-lg font-medium">Live Structure Index Calculation</h3>
        <div className="p-4 rounded-lg">
          {structureIndexResult && (
            <WineCharacteristicsDisplay
              characteristics={characteristics}
              adjustedRanges={structureIndexResult.adjustedRanges}
              showValues={true}
              title="Wine Characteristics"
              collapsible={false}
              showStructureIndex={true}
            />
          )}
        </div>
      </section>

      <section>
        <h3 className="text-lg font-medium">Structure Index Breakdown</h3>
        <div className="p-4 bg-gray-50 rounded-lg">
          <StructureIndexBreakdown
            characteristics={characteristics}
            showWineStyleRules={true}
          />
        </div>
      </section>
    </div>
  );
};
