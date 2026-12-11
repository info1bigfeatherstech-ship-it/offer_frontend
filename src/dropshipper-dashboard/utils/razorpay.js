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
async function openRazorpayCheckout(options) {
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded) {
    options.onError(new Error("Failed to load Razorpay SDK. Please check your internet connection."));
    return;
  }
  const rzpOptions = {
    key: options.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_test_TR7LF2Kmqn6Vey",
    // Your backend OWB active Razorpay test key
    amount: Math.round(options.amount),
    currency: options.currency || "INR",
    name: options.name || "OWB Dropship Fulfillment",
    description: options.description || `Payment for order ${options.internalOrderId}`,
    prefill: options.prefill || {},
    theme: {
      color: "#4F46E5"
      // Indigo
    },
    handler: async function(response) {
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
        options.onSuccess(verification);
      } catch (err) {
        options.onError(err);
      }
    },
    modal: {
      ondismiss: function() {
        options.onError(new Error("Payment window closed by user."));
      }
    }
  };
  if (options.orderId) {
    rzpOptions.order_id = options.orderId;
  }
  try {
    const razorpayInstance = new window.Razorpay(rzpOptions);
    razorpayInstance.open();
  } catch (err) {
    console.error("Error opening Razorpay checkout", err);
    options.onError(err);
  }
}
export {
  loadRazorpayScript,
  openRazorpayCheckout
};
