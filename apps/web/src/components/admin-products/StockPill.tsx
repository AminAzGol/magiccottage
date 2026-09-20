import { formatNumberFa } from "@magic-cottage/shared";
import { Badge } from "@/components/admin-ui/badge";

export function StockPill({ stock, threshold }: { stock: number; threshold: number }) {
  if (stock === 0) return <span className="text-sm text-destructive">ناموجود</span>;
  const tone =
    stock <= threshold ? "bg-warning/20 text-warning-foreground" : "bg-muted text-foreground";
  return <Badge variant="secondary" className={tone}>{formatNumberFa(stock)}</Badge>;
}
