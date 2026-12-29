import { api } from "@/lib/api-client";
import type { CartPayload, CheckoutPayload, Order, Quote, RazorpayStart, TrackResult } from "@/types";

/** Guests prove ownership of an order with the access token they received at checkout. */
const withToken = (token?: string | null) => (token ? { headers: { "X-Order-Token": token } } : undefined);

/** Quote, checkout, payment and tracking. */
export const orderService = {
  /** Server-side price for the cart, plus any issues that block checkout. */
  getQuote: async (cart: CartPayload) => (await api.post<Quote>("/orders/quote", cart, { anonymous: true })).data,

  create: async (payload: CheckoutPayload) => (await api.post<Order>("/orders", payload)).data,

  get: async (orderNo: string, token?: string | null) => (await api.get<Order>(`/orders/${encodeURIComponent(orderNo)}`, withToken(token))).data,

  getMine: (page = 1) => api.get<Order[]>("/orders/my", { query: { page } }),

  track: async (orderNo: string, phone: string) => (await api.get<TrackResult>("/orders/track", { query: { orderNo, phone }, anonymous: true })).data,

  startPayment: async (orderNo: string, token?: string | null) =>
    (await api.post<RazorpayStart>(`/orders/${encodeURIComponent(orderNo)}/pay`, undefined, withToken(token))).data,

  verifyPayment: async (orderNo: string, body: { razorpayOrderId: string; razorpayPaymentId: string; signature: string }, token?: string | null) =>
    (await api.post<Order>(`/orders/${encodeURIComponent(orderNo)}/verify`, body, withToken(token))).data,

  cancel: async (orderNo: string, token?: string | null) => (await api.post<Order>(`/orders/${encodeURIComponent(orderNo)}/cancel`, undefined, withToken(token))).data,
};
