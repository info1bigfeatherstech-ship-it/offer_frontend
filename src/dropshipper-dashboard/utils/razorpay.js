import { ordersService } from "../services/ordersService";
function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
function isPaymentCancelled(err) {
  return err?.code === "PAYMENT_CANCELLED" || err?.message === "Payment cancelled";
}

function paymentCancelledError() {
  const err = new Error("Payment cancelled");
  err.code = "PAYMENT_CANCELLED";
  return err;
}

function readFailedPaymentMessage(resp) {
  return (
    resp?.error?.description ||
    resp?.error?.reason ||
    "Payment failed. You can retry with another method in the same window."
  );
}

/**
 * Razorpay keeps checkout open after payment.failed so the user can retry.
 * Resolve only after a successful verify. Reject on dismiss only if success never started.
 */
function openVerifiedRazorpayCheckout({ checkout, verify }) {
  return new Promise(async (resolve, reject) => {
    const isLoaded = await loadRazorpayScript();
    if (!isLoaded || !window.Razorpay) {
      reject(new Error("Could not load Razorpay Checkout script"));
      return;
    }
    if (!checkout?.key || !checkout?.order_id) {
      reject(new Error("Payment order configuration missing from server"));
      return;
    }

    let settled = false;
    let successStarted = false;
    let lastFailureMessage = "";

    const finishResolve = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const finishReject = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    let rzp;
    try {
      rzp = new window.Razorpay({
        ...checkout,
        handler: async (response) => {
          if (settled) return;
          successStarted = true;
          try {
            const orderId = String(response?.razorpay_order_id || "").trim();
            const paymentId = String(response?.razorpay_payment_id || "").trim();
            const signature = String(response?.razorpay_signature || "").trim();
            if (!orderId || !paymentId || !signature) {
              throw new Error(
                "Payment succeeded but Razorpay response was incomplete. Contact support with your payment ID."
              );
            }
            const verified = await verify(response);
            finishResolve(verified);
          } catch (err) {
            finishReject(err instanceof Error ? err : new Error(err?.message || "Payment verification failed"));
          }
        },
        modal: {
          ...(checkout.modal || {}),
          ondismiss: () => {
            if (settled || successStarted) return;
            if (lastFailureMessage) {
              finishReject(new Error(lastFailureMessage));
              return;
            }
            finishReject(paymentCancelledError());
          }
        }
      });
    } catch (err) {
      finishReject(err);
      return;
    }

    rzp.on("payment.failed", (resp) => {
      if (settled || successStarted) return;
      lastFailureMessage = readFailedPaymentMessage(resp);
    });

    try {
      rzp.open();
    } catch (err) {
      finishReject(err);
    }
  });
}

async function openRazorpayCheckout(options) {
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded) {
    options.onError(new Error("Failed to load Razorpay SDK. Please check your internet connection."));
    return;
  }

  let settled = false;
  let successStarted = false;
  const finishSuccess = (verification) => {
    if (settled) return;
    settled = true;
    options.onSuccess(verification);
  };
  const finishError = (err) => {
    if (settled) return;
    settled = true;
    options.onError(err);
  };

  const rzpOptions = {
    key: options.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_test_TR7LF2Kmqn6Vey",
    amount: Math.round(options.amount),
    currency: options.currency || "INR",
    name: options.name || "OWB Dropship Fulfillment",
    description: options.description || `Payment for order ${options.internalOrderId}`,
    prefill: options.prefill || {},
    theme: {
      color: "#4F46E5"
    },
    handler: async function(response) {
      if (settled) return;
      successStarted = true;
      try {
        let verification;
        if (options.orderId && response.razorpay_signature) {
          verification = await ordersService.verifyPayment({
            orderId: options.internalOrderId,
            razorpay_order_id: response.razorpay_order_id || options.orderId,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          });
        } else {
          verification = {
            success: true,
            message: "Payment received successfully (Sandbox)",
            orderId: options.internalOrderId,
            status: "paid"
          };
        }
        finishSuccess(verification);
      } catch (err) {
        finishError(err);
      }
    },
    modal: {
      ondismiss: function() {
        if (settled || successStarted) return;
        finishError(paymentCancelledError());
      }
    }
  };
  if (options.orderId) {
    rzpOptions.order_id = options.orderId;
  }
  try {
    const razorpayInstance = new window.Razorpay(rzpOptions);
    razorpayInstance.on("payment.failed", () => {
      // Keep checkout open so the user can retry with another method.
    });
    razorpayInstance.open();
  } catch (err) {
    console.error("Error opening Razorpay checkout", err);
    finishError(err);
  }
}
export {
  isPaymentCancelled,
  loadRazorpayScript,
  openRazorpayCheckout,
  openVerifiedRazorpayCheckout
};
