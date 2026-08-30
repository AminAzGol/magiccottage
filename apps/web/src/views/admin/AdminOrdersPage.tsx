"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, formatToman, type OrderStatus } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import type { Order } from "../../lib/types";

export function AdminOrdersPage() {
  const client = useQueryClient();
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: () => api<Order[]>("/admin/orders") });

  return (
    <section className="form-panel panel">
      <h1>سفارش‌ها</h1>
      <table className="admin-table">
        <thead>
          <tr>
            <th>کد</th>
            <th>خریدار</th>
            <th>مبلغ</th>
            <th>وضعیت</th>
          </tr>
        </thead>
        <tbody>
          {(orders.data ?? []).map((order) => (
            <tr key={order.id}>
              <td>{order.code}</td>
              <td>
                {order.fullName}
                <br />
                {order.phone}
              </td>
              <td>{formatToman(order.totalToman)}</td>
              <td>
                <select
                  value={order.status}
                  onChange={(e) =>
                    api(`/admin/orders/${order.id}/status`, {
                      method: "PATCH",
                      body: JSON.stringify({ status: e.target.value }),
                    }).then(() => client.invalidateQueries({ queryKey: ["admin", "orders"] }))
                  }
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {ORDER_STATUS_LABELS[status as OrderStatus]}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
