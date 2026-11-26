import { unwrap } from "../../../problem";
import { key, type Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /wallet": (c) => c.GET("/wallet"),
  "GET /wallet/ledger": (c) => c.GET("/wallet/ledger"),
  "POST /wallet/topups": (c) =>
    c.POST("/wallet/topups", { params: { header: key() }, body: { amountSantim: 10000 } }),
  "GET /wallet/topups/{orderId}": async (c) => {
    const order = await unwrap(
      c.POST("/wallet/topups", { params: { header: key() }, body: { amountSantim: 10000 } }),
    );
    return c.GET("/wallet/topups/{orderId}", { params: { path: { orderId: order.id } } });
  },
} satisfies Record<keyof typeof OPERATIONS, Send>;
