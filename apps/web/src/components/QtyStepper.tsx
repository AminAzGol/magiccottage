import { formatNumberFa } from "@magic-cottage/shared";
import { TrashIcon } from "./Icons";

type Props = {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  label?: string;
  size?: "sm" | "md";
  tone?: "plain" | "seal";
};

function MinusMark() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function PlusMark() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function QtyStepper({
  value,
  onChange,
  min = 1,
  max,
  label = "تعداد",
  size = "md",
  tone = "plain",
}: Props) {
  const canDecrease = value > min;
  const canIncrease = max === undefined || value < max;
  const removesOnDecrease = min < 1 && value <= 1;

  return (
    <div className={`qty-stepper qty-stepper--${size} qty-stepper--${tone}`} role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={!canDecrease}
        aria-label={removesOnDecrease ? "حذف از سبد" : "کاهش تعداد"}
      >
        {removesOnDecrease ? <TrashIcon /> : <MinusMark />}
      </button>
      <span className="qty-value" aria-live="polite">
        {formatNumberFa(value)}
      </span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={!canIncrease} aria-label="افزایش تعداد">
        <PlusMark />
      </button>
    </div>
  );
}
