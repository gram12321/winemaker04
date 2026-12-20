import { useId, useState, type KeyboardEvent } from 'react';
import * as Slider from '@radix-ui/react-slider';

type Bounds = { min: number; max: number };
type Range = [number, number];

interface PreciseNumberInputProps extends Bounds {
  label: string;
  value: number;
  step: number | 'any';
  onCommit: (value: number) => void;
  className?: string;
}

// Keep partial input (including an empty field) local. Merely tabbing through a
// field must not round an existing quote or turn an optional filter on.
export function PreciseNumberInput({ label, value, min, max, step, onCommit, className }: PreciseNumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    setDraft(null);
    if (!draft) return;
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) return;
    const snapped = step === 'any' || parsed >= max
      ? parsed
      : Number((min + Math.round((parsed - min) / step) * step).toPrecision(12));
    const next = Math.min(max, Math.max(min, snapped));
    if (next !== value) onCommit(next);
  }

  return (
    <input
      type="number" inputMode="decimal" aria-label={label}
      min={min} max={max} step={step} disabled={min === max}
      value={draft ?? value}
      onChange={event => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        }
      }}
      className={className ?? 'mt-1 min-h-11 w-full min-w-0 rounded border border-gray-600 bg-gray-800 px-2 text-base text-white lg:min-h-7 lg:text-sm'}
    />
  );
}

interface SearchRangeProps extends Bounds {
  label: string;
  value: Range;
  step: number | { count: number; position: (value: number) => number; fromPosition: (position: number) => number };
  formatValue: (value: number) => string;
  onChange: (value: Range) => void;
  color: 'green' | 'blue';
}

export function SearchRange({ label, value, min, max, step, formatValue, onChange, color }: SearchRangeProps) {
  const [editing, setEditing] = useState(false);
  const fieldsId = useId();
  // Use integer stops so an irregular borrowing cap remains reachable as the
  // final stop. Hectares supply their own logarithmic position mapping.
  const count = typeof step === 'number' ? Math.ceil((max - min) / step) : step.count;
  const positions = value.map(v => typeof step === 'number'
    ? v === max ? count : Math.round((v - min) / step)
    : step.position(v));

  function fromPosition(position: number) {
    if (position <= 0) return min;
    if (position >= count) return max;
    return typeof step === 'number' ? Number((min + position * step).toPrecision(12)) : step.fromPosition(position);
  }

  function setBound(index: 0 | 1, next: number) {
    onChange(index === 0 ? [Math.min(next, value[1]), value[1]] : [value[0], Math.max(next, value[0])]);
  }

  function handleKey(event: KeyboardEvent, index: 0 | 1) {
    // Radix otherwise applies Home/End to the first/last thumb regardless of
    // focus, and reassigns focus when two values meet.
    const jump = event.shiftKey || event.key.startsWith('Page') ? 10 : 1;
    let next: number;
    switch (event.key) {
      case 'Home': next = index === 0 ? min : value[0]; break;
      case 'End': next = index === 1 ? max : value[1]; break;
      case 'PageUp': case 'ArrowUp': case 'ArrowRight': next = fromPosition(positions[index] + jump); break;
      case 'PageDown': case 'ArrowDown': case 'ArrowLeft': next = fromPosition(positions[index] - jump); break;
      default: return;
    }
    event.preventDefault();
    setBound(index, next);
  }

  const closeTogether = positions[1] - positions[0] <= count / 8;
  const ends = [0, 1] as const;
  const name = (index: 0 | 1) => `${index === 0 ? 'Minimum' : 'Maximum'} ${label}`;
  return (
    <div>
      <div className="flex items-center gap-2">
        <Slider.Root
          min={0} max={Math.max(1, count)} step={1} value={positions} disabled={min === max}
          onValueChange={next => {
            // Radix sorts crossed thumbs. Preserve the exact stationary value,
            // even if it isn't representable by a position on the track.
            const at = (i: 0 | 1) => next[i] === positions[i] ? value[i]
              : next[i] === positions[1 - i] ? value[1 - i] : fromPosition(next[i]);
            onChange([at(0), at(1)]);
          }}
          className="relative flex h-12 min-w-0 flex-1 touch-none select-none items-center lg:h-6 [&>span:focus-within]:z-10"
        >
          <Slider.Track className="relative h-2 grow rounded-full bg-gray-700">
            <Slider.Range className={`absolute h-full rounded-full ${color === 'green' ? 'bg-green-500' : 'bg-blue-500'}`} />
          </Slider.Track>
          {ends.map(index => (
            <Slider.Thumb
              key={index}
              aria-label={name(index)} aria-valuetext={formatValue(value[index])}
              aria-valuenow={value[index]} aria-valuemin={index === 0 ? min : value[0]} aria-valuemax={index === 1 ? max : value[1]}
              onKeyDown={event => handleKey(event, index)}
              className={`block size-6 rounded-full border border-gray-300 bg-white focus:outline-none focus:ring-2 lg:size-4 ${color === 'green' ? 'focus:ring-green-400' : 'focus:ring-blue-400'} ${closeTogether ? index === 0 ? 'max-lg:-translate-y-3' : 'max-lg:translate-y-3' : ''}`}
            />
          ))}
        </Slider.Root>
        <button
          type="button" className="hidden text-xs text-gray-300 underline hover:text-white lg:block"
          aria-expanded={editing} aria-controls={fieldsId} aria-label={`Edit exact ${label}`}
          onClick={() => setEditing(!editing)}
        >
          {editing ? 'Hide' : 'Edit'}
        </button>
      </div>
      <div id={fieldsId} className={`mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-3 lg:grid-cols-2 ${editing ? '' : 'lg:hidden'}`}>
        {ends.map(index => (
          <label key={index} className="min-w-0 text-xs text-gray-300">
            {index === 0 ? 'Minimum' : 'Maximum'}
            <PreciseNumberInput
              label={name(index)} value={value[index]}
              min={index === 0 ? min : value[0]} max={index === 1 ? max : value[1]}
              step={typeof step === 'number' ? step : 'any'}
              onCommit={next => setBound(index, next)}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
