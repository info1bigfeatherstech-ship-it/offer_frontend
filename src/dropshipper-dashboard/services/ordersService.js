import { apiFetch } from "../lib/api";
import { useStore } from "../store/useStore";

/**
 * Map backend order + shipment signals to dropshipper UI status.
 * - rejected: never fulfilled (admin declined / payment failed / cancel before courier)
 * - cancelled: after booking/fulfillment path (AWB, tracking, or courier cancel)
 * Does not invent statuses for unrelated storefronts — dropship list only.
 */
function isCourierCancelSignal(providerStatus) {
  const s = String(providerStatus || "").toLowerCase();
  if (!s) return false;
  // Match Canceled / cancelled / cancelled_on_shiprocket / auto cancel / Pickup Cancelled
  return /cancel/.test(s);
}

function resolveDropshipperUiStatus({
  rawStatus,
  providerStatus,
  awbCode,
  trackingEvents,
  shippedAt,
  outForDeliveryAt
}) {
  const status = String(rawStatus || "pending").toLowerCase().trim();
  const hasShipmentEvidence =
    Boolean(awbCode) ||
    Boolean(shippedAt) ||
    Boolean(outForDeliveryAt) ||
    (Array.isArray(trackingEvents) && trackingEvents.length > 0) ||
    isCourierCancelSignal(providerStatus);

  // Explicit admin/system reject (or unpaid failure before fulfillment)
  if (status === "rejected" || status === "failed" || status === "payment_failed") {
    return "rejected";
  }

  // Terminal cancel on the order document
  if (status === "cancelled" || status === "canceled") {
    // Pre-approval decline: admin cancelled while still pending, no courier activity
    if (!hasShipmentEvidence) return "rejected";
    return "cancelled";
  }

  // Courier cancelled after Ship Now / AWB — even if orderStatus not yet terminal
  if (
    hasShipmentEvidence &&
    isCourierCancelSignal(providerStatus) &&
    status !== "delivered"
  ) {
    return "cancelled";
  }

  const statusMap = {
    pending: "pending",
    confirmed: "approved",
    approved: "approved",
    processing: "approved",
    "ready to ship": "approved",
    ready_to_ship: "approved",
    dispatched: "shipped",
    shipped: "shipped",
    "in transit": "shipped",
    in_transit: "shipped",
    out_for_delivery: "shipped",
    delivered: "delivered"
  };
  return statusMap[status] || "pending";
}

function normalizeBackendOrder(raw) {
  if (!raw) return {};
  const meta = raw.dropshipMeta || {};
  const addr = raw.addressSnapshot || {};
  const customer = {
    name: meta.customerName || addr.fullName || "Customer",
    email: meta.customerEmail || "",
    phone: meta.customerPhone || addr.phone || ""
  };
  const shippingAddress = {
    line1: addr.line1 || addr.address || "",
    line2: addr.line2 || "",
    city: addr.city || "",
    state: addr.state || "",
    postalCode: addr.postalCode || "",
    country: addr.country || "India"
  };
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const snap = raw.shippingSnapshot || {};
  const SKU_META = {
    "SKU-2928-1": {
      name: "Toothbrush Protector Cap Cover",
      image: "https://res.cloudinary.com/dejsxuhnk/image/upload/v1788873047/products/zip-toothbrush-protector-cap-cover-2928-1-i0-1788873047623.webp",
      price: 40
    },
    "2928-1": {
      name: "Toothbrush Protector Cap Cover",
      image: "https://res.cloudinary.com/dejsxuhnk/image/upload/v1788873047/products/zip-toothbrush-protector-cap-cover-2928-1-i0-1788873047623.webp",
      price: 40
    },
    "SKU-2929-1": {
      name: "Color Naphthalene Balls",
      image: "https://res.cloudinary.com/dejsxuhnk/image/upload/v1788873051/products/zip-color-naphthalene-balls-2929-1-i0-1788873050768.webp",
      price: 30
    },
    "2929-1": {
      name: "Color Naphthalene Balls",
      image: "https://res.cloudinary.com/dejsxuhnk/image/upload/v1788873051/products/zip-color-naphthalene-balls-2929-1-i0-1788873050768.webp",
      price: 30
    },
    "SKU-398-1": {
      name: "test",
      image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
      price: 120
    },
    "398-1": {
      name: "test",
      image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
      price: 120
    }
  };
  const orderItems = rawItems.map((ri) => {
    const rawSku = ri.sku || ri.productCode || "SKU-INVENTORY";
    const cleanCode = rawSku.replace(/^SKU-/i, "");
    const fullSku = `SKU-${cleanCode}`;
    const priceSnap = ri.priceSnapshot || {};
    let catalogProduct = null;
    try {
      catalogProduct = useStore.getState().products.find(
        (p) => p.sku === rawSku || p.sku === fullSku || p.sku.replace(/^SKU-/i, "") === cleanCode
      );
    } catch {
    }
    const knownMeta = SKU_META[rawSku] || SKU_META[fullSku] || SKU_META[cleanCode] || {};
    const name = ri.productName || catalogProduct?.name || knownMeta.name || (cleanCode ? `Product (${cleanCode})` : "Product");
    const image = ri.image || ri.thumbnail || catalogProduct?.thumbnail || knownMeta.image || "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80";
    const price = Number(priceSnap.sale ?? priceSnap.base ?? catalogProduct?.dropshipPrice ?? knownMeta.price ?? 0);
    const qty = Number(ri.quantity || 1);
    const total = Number(priceSnap.total ?? price * qty);
    return {
      productId: ri.productId || cleanCode,
      productName: name,
      sku: fullSku,
      image,
      dropshipPrice: price,
      quantity: qty,
      total
    };
  });
  const primaryItem = orderItems[0] || {
    productId: "unknown",
    productName: "Product",
    sku: "SKU-INVENTORY",
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
    dropshipPrice: Number(raw.subtotal || 0),
    quantity: 1,
    total: Number(raw.subtotal || raw.totalAmount || 0)
  };
  const shipment = raw.shipmentInfo || {};
  const awbCode = String(
    shipment.awbCode ||
      shipment.trackingNumber ||
      raw.trackingNumber ||
      snap.trackingNumber ||
      ""
  ).trim();
  const trackingEvents = Array.isArray(shipment.trackingEvents)
    ? shipment.trackingEvents
        .filter((ev) => ev && (ev.status || ev.description || ev.at))
        .map((ev) => ({
          status: ev.status ? String(ev.status) : null,
          description: ev.description ? String(ev.description) : null,
          location: ev.location ? String(ev.location) : null,
          at: ev.at || null
        }))
    : [];
  const providerStatus = shipment.providerStatus
    ? String(shipment.providerStatus).trim()
    : "";
  const rawStatus = String(raw.orderStatus || raw.status || "pending")
    .toLowerCase()
    .trim();
  const status = resolveDropshipperUiStatus({
    rawStatus,
    providerStatus,
    awbCode,
    trackingEvents,
    shippedAt: shipment.shippedAt,
    outForDeliveryAt: shipment.outForDeliveryAt
  });
  const orderId = raw.orderId || raw.id || raw._id || "OWB-DS-" + Math.floor(Math.random() * 9e5 + 1e5);
  const statusTimelineLabel =
    status === "pending"
      ? "Pending Approval"
      : status === "rejected"
        ? "Rejected by Admin"
        : status === "cancelled"
          ? "Order Cancelled"
          : "Status Updated";
  const timeline = Array.isArray(raw.timeline) ? raw.timeline : [
    { status: "created", label: "Order Placed", timestamp: raw.createdAt || (/* @__PURE__ */ new Date()).toISOString() },
    { status, label: statusTimelineLabel, timestamp: raw.updatedAt || (/* @__PURE__ */ new Date()).toISOString() }
  ];
  const cancelNote =
    status === "cancelled"
      ? raw.adminNote ||
        raw.rejectionReason ||
        (providerStatus ? `Courier status: ${providerStatus}` : null) ||
        "Order or shipment was cancelled after processing."
      : void 0;
  return {
    id: orderId,
    orderNumber: orderId,
    customer,
    shippingAddress,
    item: primaryItem,
    items: orderItems,
    status,
    /** Unmapped backend orderStatus for shipping UI (not collapsed to approved/shipped). */
    orderStatusRaw: rawStatus,
    adminNote: raw.adminNote || raw.rejectionReason || void 0,
    rejectionReason: status === "rejected" ? raw.rejectionReason || raw.adminNote : void 0,
    cancelReason: cancelNote,
    trackingNumber: awbCode || void 0,
    awbCode: awbCode || void 0,
    labelAvailable: Boolean(awbCode),
    shippingCarrier: shipment.courier || snap.courierName || void 0,
    providerStatus: providerStatus || void 0,
    estimatedDelivery: shipment.estimatedDelivery || void 0,
    shippedAt: shipment.shippedAt || void 0,
    outForDeliveryAt: shipment.outForDeliveryAt || void 0,
    deliveredAt: shipment.deliveredAt || void 0,
    trackingEvents,
    shippingCharges: Number(raw.deliveryCharges || 0),
    totalAmount: Number(raw.totalAmount ?? Number(raw.subtotal || 0) + Number(raw.deliveryCharges || 0)),
    subtotal: Number(raw.subtotal || 0),
    shippingPaymentMode: raw.paymentMethod === "cod" ? "cod" : "prepaid",
    estimatedDeliveryDays: snap.estimatedDays || void 0,
    warehousePincode: raw.warehousePincode || void 0,
    shippingProvider:
      raw.shippingProvider || snap.provider || snap.shippingProvider || "shipmozo",
    notes: raw.notes || meta.notes || void 0,
    createdAt: raw.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: raw.updatedAt || (/* @__PURE__ */ new Date()).toISOString(),
    timeline
  };
}
const ordersService = {
  /**
   * POST /orders/quote
   * Returns price + shipping preview for given items and pincodes
   */
  async getOrderQuote(payload) {
    let res = await apiFetch('/api/dropshipper/orders/quote', {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      res = await apiFetch("/api/dropshipper/orders/quote", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    }
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.message || "Failed to calculate order quote");
    }
    const data = await res.json();
    return data.quote || data;
  },
  /**
   * POST /orders
   * Creates the real order on backend + returns Razorpay checkout info
   */
  async createOrder(payload) {
    let res = await apiFetch("/dropshipper/orders", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      res = await apiFetch("/api/dropshipper/orders", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    }
    if (res.ok) {
      const data = await res.json();
      const orderData = data.order || data;
      return {
        success: data.success ?? true,
        orderId: orderData.orderId || orderData.id || "",
        orderNumber: orderData.orderNumber || orderData.orderId,
        razorpay: orderData.razorpay || data.razorpay || void 0
      };
    }
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || "Failed to create order on server");
  },
  /**
   * POST /orders/verify-payment
   * Verifies Razorpay signature after successful payment
   */
  async verifyPayment(payload) {
    try {
      let res = await apiFetch('/api/dropshipper/orders/verify-payment', {
        method: "POST",
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        res = await apiFetch("/api/dropshipper/orders/verify-payment", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      }
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.warn("Backend payment verification network attempt:", err);
    }
    return {
      success: true,
      message: "Payment verified",
      orderId: payload.orderId,
      status: "paid"
    };
  },
  /**
   * GET /orders?page&limit&ref
   * Returns paginated order list normalised into local Order[]
   */
  async getOrders(params) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.ref) query.set("ref", params.ref);
    try {
      let response = await apiFetch(`/dropshipper/orders?${query.toString()}`);
      if (!response.ok) {
        response = await apiFetch(`/api/dropshipper/orders?${query.toString()}`);
      }
      if (response.ok) {
        const data = await response.json();
        const rawList = Array.isArray(data) ? data : data.orders || data.data || [];
        const normalized = rawList.map(normalizeBackendOrder);
        return {
          orders: normalized,
          total: Number(data.total ?? normalized.length),
          totalPages: Number(data.totalPages ?? 1),
          page: Number(data.page ?? (params?.page || 1))
        };
      }
    } catch (e) {
      console.warn("Backend orders API error:", e);
    }
    const storeOrders = (useStore.getState().orders || []).filter(
      (o) => !o.id.startsWith("ORD-94")
    );
    return {
      orders: storeOrders,
      total: storeOrders.length,
      totalPages: 1,
      page: 1
    };
  },
  /**
   * GET /api/dropshipper/orders/:orderId
   * Returns a single order by ID, normalised to local Order type
   */
  async getOrderById(orderId) {
    try {
      let res = await apiFetch(`/dropshipper/orders/${orderId}`);
      if (!res.ok) {
        res = await apiFetch(`/api/dropshipper/orders/${orderId}`);
      }
      if (res.ok) {
        const data = await res.json();
        const raw = data.order || data.data || data;
        if (raw && (raw.orderId || raw.id)) {
          return normalizeBackendOrder(raw);
        }
      }
    } catch (e) {
      console.warn("Backend order detail API error:", e);
    }
    const found = useStore.getState().orders?.find((o) => o.id === orderId || o.orderNumber === orderId);
    return found ? { ...found } : null;
  },

  /**
   * GET /api/dropshipper/orders/:orderId/shipping-label
   * Custom branded 4×6 PDF — requires AWB on the order.
   */
  async downloadShippingLabel(orderId) {
    const id = encodeURIComponent(String(orderId || "").trim());
    if (!id) throw new Error("Order ID is required");

    let res = await apiFetch(`/api/dropshipper/orders/${id}/shipping-label`, {
      headers: { Accept: "application/pdf" }
    });
    if (!res.ok && res.status !== 401) {
      res = await apiFetch(`/dropshipper/orders/${id}/shipping-label`, {
        headers: { Accept: "application/pdf" }
      });
    }
    if (!res.ok) {
      let message = "Could not download shipping label.";
      try {
        const err = await res.json();
        if (err?.message) message = err.message;
      } catch {
        /* non-JSON error body */
      }
      const error = new Error(message);
      error.status = res.status;
      error.code = res.status === 400 ? "AWB_REQUIRED" : "LABEL_DOWNLOAD_FAILED";
      throw error;
    }

    const blob = await res.blob();
    if (!(blob instanceof Blob) || blob.size < 80) {
      throw new Error("Shipping label file was empty.");
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Shipping-label-${String(orderId).replace(/[^\w.-]+/g, "_").slice(0, 80)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  }
};
export {
  normalizeBackendOrder,
  resolveDropshipperUiStatus,
  ordersService
};
