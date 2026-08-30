"use client";

import { formatNumberFa } from "@magic-cottage/shared";

export function PriceRangePicker({
  min,
  max,
  step = 10_000,
  valueMin,
  valueMax,
  onChange,
}: {
  min: number;
  max: number;
  step?: number;
  valueMin: number;
  valueMax: number;
  onChange: (min: number, max: number) => void;
}) {
  const a = Math.min(Math.max(valueMin, min), max);
  const b = Math.min(Math.max(valueMax, min), max);
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  const span = Math.max(max - min, 1);
  const resolvedStep = span < step ? 1 : step;
  const lowPct = ((low - min) / span) * 100;
  const highPct = ((high - min) / span) * 100;
  const minZ = low > min + span * 0.5 ? 5 : 4;

  function clampLow(next: number) {
    onChange(Math.min(Math.max(next, min), high), high);
  }

  function clampHigh(next: number) {
    onChange(low, Math.max(Math.min(next, max), low));
  }

  return (
    <fieldset className="price-range">
      <legend>محدودهٔ قیمت</legend>
      <p className="range-readout">
        از {formatNumberFa(low)} تا {formatNumberFa(high)} تومان
      </p>
      <div className="range-slider" dir="ltr">
        <div className="range-track" aria-hidden="true">
          <span className="range-fill" style={{ left: `${lowPct}%`, right: `${100 - highPct}%` }} />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={resolvedStep}
          value={low}
          aria-label="حداقل قیمت به تومان"
          style={{ zIndex: minZ }}
          onChange={(event) => clampLow(Number(event.target.value))}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={resolvedStep}
          value={high}
          aria-label="حداکثر قیمت به تومان"
          style={{ zIndex: 4 }}
          onChange={(event) => clampHigh(Number(event.target.value))}
        />
      </div>
    </fieldset>
  );
}
