type TorobLine = {
  id: string;
  productName: string;
  skuLabel: string | null;
  pieceName: string | null;
  quantity: number;
  lineTotalToman: number;
  category: string;
};

export function buildTorobCartList(input: {
  orderCode: string;
  subtotalToman: number;
  shippingToman: number;
  totalToman: number;
  items: TorobLine[];
}) {
  const subtotalRial = input.subtotalToman * 10;
  const shippingRial = input.shippingToman * 10;
  const totalRial = input.totalToman * 10;
  return [
    {
      cartId: input.orderCode,
      totalAmount: totalRial,
      taxAmount: 0,
      shippingAmount: shippingRial,
      isTaxIncluded: true,
      isShipmentIncluded: false,
      cartItems: input.items.map((item) => {
        const label = item.skuLabel || item.pieceName;
        const name = label ? `${item.productName} (${label})` : item.productName;
        return {
          id: item.id,
          name: name.slice(0, 200),
          count: item.quantity,
          amount: item.lineTotalToman * 10,
          category: item.category.slice(0, 200) || "عمومی",
          commissionType: "0",
        };
      }),
    },
  ];
}

export function parseTorobMerchantTransactionId(transactionId: string, orderCode: string) {
  const prefix = `${orderCode}-`;
  if (!transactionId.startsWith(prefix)) return null;
  return transactionId.slice(prefix.length) || null;
}