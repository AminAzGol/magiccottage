"use client";

import { formatToman } from "@magic-cottage/shared";
import { RequiredMark } from "./RequiredMark";

export function MoneyField({
  label,
  value,
  onChange,
  hint,
  required = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
  required?: boolean;
}) {
  const safe = Number.isFinite(value) ? value : 0;

  return (
    <label className="form-row">
      <span>
        {label}
        {required ? (
          <>
            {" "}
            <RequiredMark />
          </>
        ) : null}
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={required ? 1 : 0}
        required={required}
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
