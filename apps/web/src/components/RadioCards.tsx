"use client";

import { useId } from "react";

export type RadioCardOption = { value: string; label: string };

export function RadioCards({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioCardOption[];
}) {
  const generatedName = useId();
  const groupName = name ?? generatedName;

  return (
    <fieldset className="choice-list">
      <legend>{legend}</legend>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label key={option.value} className={`choice${selected ? " is-selected" : ""}`}>
            <input
              type="radio"
              name={groupName}
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
            />
            <span className="choice-mark" aria-hidden="true" />
            <span className="choice-label">{option.label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
