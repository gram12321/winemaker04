import { useState, useMemo } from 'react';
import { BASE_BALANCED_RANGES } from '@/lib/constants/grapeConstants';
import { WineCharacteristicsDisplay, CharacteristicSliderGrid } from '@/components/ui';
import { WineCharacteristics } from '@/lib/types/types';
import { UnifiedTooltip } from '@/components/ui/shadCN/tooltip';
import { RANGE_ADJUSTMENTS } from '@/lib/wineStructure';
import { calculateMidpointCharacteristics, createAdjustedRangesRecord, clamp01, RESET_BUTTON_CLASSES } from '@/lib/utils';
import { getCharacteristicIconSrc } from '@/lib/utils/icons';

export function DynamicRangeTab() {
  const baseRanges = BASE_BALANCED_RANGES;
  
  const [sliderValues, setSliderValues] = useState<WineCharacteristics>(calculateMidpointCharacteristics());
  const adjustedRanges = useMemo(() => {
    const adjusted = createAdjustedRangesRecord();

    for (const [k, v] of Object.entries(sliderValues)) {
      const source = k as keyof WineCharacteristics;
      const rulesByDir = RANGE_ADJUSTMENTS[source];
      if (!rulesByDir) continue;

      const [min, max] = baseRanges[source];
      const midpoint = (min + max) / 2;
      const fullRange = Math.max(0.0001, max - min);
      const deviationPct = (v - midpoint) / fullRange; // -0.5..+0.5 within range
      if (Math.abs(deviationPct) < 1e-6) continue;

      const direction = deviationPct > 0 ? 'above' : 'below';
      const set = rulesByDir[direction];
      const rules = set?.rangeShifts;
      if (!rules || rules.length === 0) continue;

      for (const rule of rules) {
        const target = rule.target;
        const [tmin, tmax] = adjusted[target];
        const targetWidth = Math.max(0.0001, tmax - tmin);
        const delta = rule.shiftPerUnit * deviationPct * targetWidth;
        let newMin = tmin + delta;
        let newMax = tmax + delta;

        if (rule.clamp) {
          newMin = Math.max(rule.clamp[0], newMin);
          newMax = Math.min(rule.clamp[1], newMax);
        }

        newMin = clamp01(newMin);
        newMax = clamp01(newMax);
        if (newMax - newMin < 0.02) {
          const center = (newMin + newMax) / 2;
          newMin = clamp01(center - 0.01);
          newMax = clamp01(center + 0.01);
        }

        adjusted[target] = [newMin, newMax];
      }
    }

    return adjusted;
  }, [sliderValues]);

  // Calculate structure index for demonstration (currently unused in this tab)
  // const structureIndexResult = calculateStructureIndex(sliderValues, baseRanges, RANGE_ADJUSTMENTS, RULES);

  return (
    <div>
      <div className="space-y-6">
        <section>
          <h2 className="text-xl font-semibold">Dynamic Range</h2>
          <p className="text-sm text-gray-600 mt-1">
            Characteristic ranges shift based on other traits' values.
          </p>
        </section>

        <section>
          <h3 className="text-lg font-medium">Interactive Range Adjustments</h3>
          <div className="flex flex-wrap justify-between items-center gap-3 mb-4 lg:flex-nowrap lg:gap-0">
            <p className="text-sm text-gray-600">
              Adjust sliders to see how characteristics affect each other's ranges.
            </p>
            <button
              onClick={() => setSliderValues(calculateMidpointCharacteristics())}
              className={`${RESET_BUTTON_CLASSES} max-lg:min-h-11 whitespace-normal`}
            >
              Reset to Midpoints
            </button>
          </div>
          
          <CharacteristicSliderGrid
            characteristics={sliderValues}
            onChange={(key, value) => setSliderValues(prev => ({ ...prev, [key]: value }))}
            className="mt-3"
          />
        </section>

        <section>
          <h3 className="text-lg font-medium">Adjusted Ranges (Live Preview)</h3>
          <div className="p-4 rounded-lg">
            <WineCharacteristicsDisplay
              characteristics={sliderValues}
              adjustedRanges={adjustedRanges as any}
              showValues={true}
              title="Wine Characteristics"
              collapsible={false}
              showStructureIndex={true}
            />
          </div>
        </section>

        <section>
          <h3 className="text-lg font-medium">Rule Summary (Visual)</h3>
          <p className="text-sm text-gray-600 mt-1">
            Shows how traits affect each other's ranges.
          </p>
          <div className="mt-2 divide-y rounded border">
            {Object.entries(RANGE_ADJUSTMENTS).map(([source, dirs]) => (
              <div key={source} className="p-2">
                <div className="font-medium capitalize flex items-center gap-2 text-sm">
                  <UnifiedTooltip
                    content={<p>{source}</p>}
                    title={`${source} characteristic`}
                    side="top"
                    sideOffset={4}
                    className="max-w-xs"
                    variant="panel"
                    density="compact"
                  >
                    <img src={getCharacteristicIconSrc(source)} alt={`${source} icon`} className="w-4 h-4 opacity-80 cursor-help" />
                  </UnifiedTooltip>
                  <span>{source}</span>
                </div>
                {(['above','below'] as const).map(dir => {
                  const set = (dirs as any)[dir];
                  const rules = set?.rangeShifts || [];
                  if (!rules.length) return null;
                  return (
                    <div key={dir} className="mt-1 ml-6 text-xs text-gray-700">
                      <div className="italic">{dir === 'above' ? '↑ when above midpoint' : '↓ when below midpoint'}</div>
                      <ul className="ml-4 list-disc">
                        {rules.map((r: any, idx: number) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <UnifiedTooltip
                                content={<p>{r.target}</p>}
                                title={`${r.target} characteristic`}
                                side="top"
                                sideOffset={4}
                                className="max-w-xs"
                                variant="panel"
                                density="compact"
                              >
                                <img src={getCharacteristicIconSrc(r.target)} className="w-3 h-3 opacity-80 cursor-help" />
                              </UnifiedTooltip>
                              <span className="capitalize">{r.target}</span>
                            </span>
                            <span>range {r.shiftPerUnit < 0 ? '↓' : '↑'} (strength {Math.abs(r.shiftPerUnit)})</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-lg font-medium">How this affects structure index</h3>
          <p className="text-sm text-gray-600 mt-1">
            Structure index scoring uses shifted ranges for more realistic results.
          </p>
        </section>
      </div>
    </div>
  );
};


