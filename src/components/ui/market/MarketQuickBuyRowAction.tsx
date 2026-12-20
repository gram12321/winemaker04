import React from 'react';
import { Slider } from '@/components/ui/shadCN/slider';
import { MarketQuantityInput } from './MarketQuantityInput';

interface MarketQuickBuyRowActionProps {
  quantity: number;
  maxQuantity: number;
  onQuantityChange: (quantity: number) => void;
  disabled?: boolean;
  unitLabel?: string;
}

export const MarketQuickBuyRowAction: React.FC<MarketQuickBuyRowActionProps> = ({
  quantity,
  maxQuantity,
  onQuantityChange,
  disabled = false,
  unitLabel = 'kg',
}) => {
  const boundedQuantity = Math.min(Math.max(1, Math.round(quantity)), maxQuantity);

  if (maxQuantity <= 1) {
    return (
      <div className="w-full lg:w-[132px] ml-auto text-right text-[11px] text-gray-400">
        {maxQuantity} {unitLabel}
      </div>
    );
  }

  return (
    <div className="w-full lg:w-[132px] space-y-2 ml-auto lg:space-y-1">
      <div>
        <Slider
          aria-label={`Quantity in ${unitLabel}`}
          value={[boundedQuantity]}
          min={1}
          max={maxQuantity}
          step={1}
          onValueChange={(value) => onQuantityChange(value[0] ?? 1)}
          disabled={disabled}
        />
      </div>
      <MarketQuantityInput label={`Quantity (${unitLabel})`} value={boundedQuantity} max={maxQuantity}
        disabled={disabled} onChange={onQuantityChange} />
      <div className="flex items-center justify-end gap-1">
        <span className="text-[11px] text-gray-400 whitespace-nowrap">{boundedQuantity} {unitLabel}</span>
      </div>
    </div>
  );
};
