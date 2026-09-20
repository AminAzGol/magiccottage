import { PRODUCT_STATUS_LABELS, type ProductStatus } from "@magic-cottage/shared";
import { Badge } from "@/components/admin-ui/badge";

export function ProductStatusBadge({
  status,
  stock,
  threshold,
}: {
  status: ProductStatus;
  stock: number;
  threshold: number;
}) {
  if (status === "DRAFT") {
    return <Badge variant="secondary">{PRODUCT_STATUS_LABELS.DRAFT}</Badge>;
  }
  if (stock === 0) {
    return <Badge variant="destructive">ناموجود</Badge>;
  }
  if (stock <= threshold) {
    return <Badge className="bg-warning text-warning-foreground">موجودی کم</Badge>;
  }
  if (status === "INACTIVE") {
    return <Badge variant="secondary">{PRODUCT_STATUS_LABELS.INACTIVE}</Badge>;
  }
  return <Badge className="bg-success text-success-foreground">{PRODUCT_STATUS_LABELS.ACTIVE}</Badge>;
}
