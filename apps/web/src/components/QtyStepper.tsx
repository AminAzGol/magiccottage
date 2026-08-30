import { formatNumberFa } from "@magic-cottage/shared";

type Props = {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  label?: string;
  size?: "sm" | "md";
};

export function QtyStepper({ value, onChange, min = 1, max, label = "تعداد", size = "md" }: Props) {
  const canDecrease = value > min;
  const canIncrease = max === undefined || value < max;

  return (
    <div className={`qty-stepper qty-stepper--${size}`} role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={!canDecrease}
        aria-label="کاهش تعداد"
      >
        −
      </button>
      <span className="qty-value" aria-live="polite">
        {formatNumberFa(value)}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={!canIncrease}
        aria-label="افزایش تعداد"
      >
        +
      </button>
    </div>
  );
}
