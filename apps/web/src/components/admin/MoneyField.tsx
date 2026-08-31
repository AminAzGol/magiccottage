"use client";

import { formatToman } from "@magic-cottage/shared";

export function MoneyField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  const safe = Number.isFinite(value) ? value : 0;

  return (
    <label className="form-row">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={safe}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="field-hint">
        {hint ?? formatToman(safe)}
        <span className="field-hint-latin" dir="ltr">
          {safe.toLocaleString("en-US")}
        </span>
      </span>
    </label>
  );
}
