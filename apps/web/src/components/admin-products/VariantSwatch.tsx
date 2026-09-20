export function VariantSwatch({
  summary,
}: {
  summary: { label: string | null; colorHex: string | null; count: number };
}) {
  if (!summary.count) return <span className="text-muted-foreground">—</span>;
  if (summary.count > 1) {
    return (
      <span className="inline-flex items-center gap-2 text-sm">
        <span
          aria-hidden
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: "conic-gradient(#e11,#3b82f6,#22c55e,#eab308,#e11)",
          }}
        />
        چند رنگ
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      {summary.colorHex ? (
        <span
          aria-hidden
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            backgroundColor: summary.colorHex,
            border: "1px solid rgba(0,0,0,0.12)",
          }}
        />
      ) : null}
      {summary.label}
    </span>
  );
}
