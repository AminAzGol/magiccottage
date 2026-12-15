import { buildTorobCartList, parseTorobMerchantTransactionId } from "../src/payments/torobpay-cart";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const cart = buildTorobCartList({
  orderCode: "412345",
  subtotalToman: 90_000,
  shippingToman: 10_000,
  totalToman: 100_000,
  items: [
    {
      id: "line-1",
      productName: "گلدان",
      skuLabel: null,
      pieceName: null,
      quantity: 1,
      lineTotalToman: 90_000,
      category: "خانه",
    },
  ],
});

assert(cart[0].totalAmount === 1_000_000, "total rial");
assert(cart[0].cartItems[0].amount === 900_000, "line rial");
assert(parseTorobMerchantTransactionId("412345-audit-id", "412345") === "audit-id", "parse txn");
console.log("torobpay cart verify: ok");