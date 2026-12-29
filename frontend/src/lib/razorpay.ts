import { orderService } from "@/services";
import type { Order } from "@/types";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: () => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

/** Razorpay's checkout script is loaded only when a customer actually pays. */
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment window. Please check your connection and try again."));
    document.body.appendChild(script);
  });
}

export type PaymentOutcome = { status: "paid"; order: Order } | { status: "dismissed" };

/**
 * Open Razorpay Checkout for an order that is waiting for payment.
 * Resolves with the paid order once the backend has verified the signature,
 * or with "dismissed" if the customer closes the window (they can retry from the order page).
 */
export async function payForOrder(order: Order, token: string | null | undefined, shop: { name: string; color: string }): Promise<PaymentOutcome> {
  const [start] = await Promise.all([orderService.startPayment(order.orderNo, token), loadCheckout()]);

  return new Promise<PaymentOutcome>((resolve, reject) => {
    const checkout = new window.Razorpay!({
      key: start.keyId,
      amount: start.amount,
      currency: start.currency,
      order_id: start.razorpayOrderId,
      name: shop.name,
      description: `Order ${order.orderNo}`,
      prefill: { name: order.customer.name, contact: order.customer.phone, email: order.customer.email || undefined },
      theme: { color: shop.color },
      handler: async (response: RazorpayResponse) => {
        try {
          const paid = await orderService.verifyPayment(
            order.orderNo,
            { razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, signature: response.razorpay_signature },
            token,
          );
          resolve({ status: "paid", order: paid });
        } catch (err) {
          reject(err);
        }
      },
      modal: { ondismiss: () => resolve({ status: "dismissed" }) },
    });
    checkout.open();
  });
}
