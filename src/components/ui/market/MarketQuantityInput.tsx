import { useState } from 'react';

interface MarketQuantityInputProps {
  label: string;
  value: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function MarketQuantityInput({ label, value, max, disabled, onChange }: MarketQuantityInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <label className="block text-xs text-gray-400 lg:sr-only lg:focus-within:not-sr-only">
      {label}
      <input type="number" inputMode="numeric" min={1} max={max} step={1} disabled={disabled}
        value={draft ?? value}
        onChange={(event) => {
          const input = event.currentTarget;
          setDraft(input.value);
          // Keep the quote in sync before the user taps Buy/Sell, even while the field is focused.
          if (Number.isFinite(input.valueAsNumber)) onChange(Math.min(max, Math.max(1, Math.round(input.valueAsNumber))));
        }}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
        onBlur={() => setDraft(null)}
        className="mt-1 max-lg:min-h-11 w-full rounded border border-gray-600 bg-gray-900 px-2 py-2 text-base text-white disabled:opacity-50" />
    </label>
  );
}
