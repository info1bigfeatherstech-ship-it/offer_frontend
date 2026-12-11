import { useState, useRef, useEffect } from "react";
import { Drawer } from "../common/Drawer";
import { StatusBadge } from "../common/StatusBadge";
import { formatCurrency, formatDateTime } from "../../utils/formatters";
import {
  downloadOrderPDF,
  downloadOrderCSV,
  downloadProductImage,
} from "../../utils/exportUtils";
import { ordersService } from "../../services/ordersService";
import { useStore } from "../../store/useStore";
import {
  FileText,
  Download,
  Image as ImageIcon,
  User,
  MapPin,
  Clock,
  CheckCircle2,
  Truck,
  PackageCheck,
  ZoomIn,
  AlertOctagon,
  Ban,
  Copy,
  Check,
  Tag,
  Loader2,
  Navigation,
  Package,
  ChevronDown,
} from "lucide-react";

/** Human label for carrier / order shipping status — display only. */
function formatShippingStatusLabel(raw) {
  const s = String(raw || "")
    .trim()
    .replace(/[_-]+/g, " ");
  if (!s) return null;
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Prefer readable description when status is a short courier code (9, DRC, OFP…). */
function resolveTrackTitle(ev) {
  const status = String(ev?.status || "").trim();
  const desc = String(ev?.description || "").trim();
  const codeLike =
    !status ||
    status.length <= 4 ||
    (/^[A-Z0-9_-]+$/i.test(status) && status.length <= 8);
  if (desc && codeLike) return formatShippingStatusLabel(desc) || desc;
  if (status) return formatShippingStatusLabel(status) || status;
  if (desc) return formatShippingStatusLabel(desc) || desc;
  return "Update";
}

/** Sticky / non-progress courier labels that Shiprocket/admin sync often re-emits. */
function isNoisyTrackingTitle(title) {
  const t = String(title || "").toLowerCase().trim();
  return (
    t === "custom order" ||
    t === "new" ||
    t === "order placed" ||
    t === "shipment update" ||
    /cancelled_on_shiprocket|cancelled on shiprocket/.test(t)
  );
}

/**
 * Collapse provider noise: same title (+ same detail) within a window,
 * and consecutive sticky labels (e.g. Custom Order x4 from sync polls).
 * Keeps meaningful repeats on different days (e.g. Pickup Not Done).
 */
function dedupeTimelineEvents(events) {
  const NEAR_MS = 30 * 60 * 1000; // 30 min — sync polls land 2–5 min apart
  const out = [];
  for (const ev of events) {
    const t = ev.at ? Date.parse(ev.at) : NaN;
    const title = String(ev.title || "").toLowerCase();
    const detail = String(ev.detail || "").toLowerCase();
    const last = out[out.length - 1];

    // Consecutive identical sticky status → keep newest only (list is newest-first)
    if (
      last &&
      String(last.title || "").toLowerCase() === title &&
      String(last.detail || "").toLowerCase() === detail &&
      isNoisyTrackingTitle(ev.title)
    ) {
      continue;
    }

    const isDup = out.some((prev) => {
      const sameTitle =
        String(prev.title || "").toLowerCase() === title;
      const sameDetail =
        String(prev.detail || "").toLowerCase() === detail;
      if (!sameTitle || !sameDetail) return false;
      const tp = prev.at ? Date.parse(prev.at) : NaN;
      if (Number.isFinite(t) && Number.isFinite(tp)) {
        const windowMs = isNoisyTrackingTitle(ev.title)
          ? 6 * 60 * 60 * 1000 // 6h for Custom Order / NEW spam
          : NEAR_MS;
        return Math.abs(t - tp) <= windowMs;
      }
      return (
        String(prev.location || "").toLowerCase() ===
        String(ev.location || "").toLowerCase()
      );
    });
    if (!isDup) out.push(ev);
  }
  return out;
}

/**
 * Prefer live carrier scans; else milestone timestamps already on the order.
 * Never invents fake courier history. Dedupes noisy provider repeats.
 */
function buildShippingTimeline(order) {
  const scans = Array.isArray(order.trackingEvents) ? order.trackingEvents : [];
  if (scans.length > 0) {
    const mapped = scans.map((ev) => {
      const title = resolveTrackTitle(ev);
      const detailRaw = String(ev.description || "").trim();
      const detail =
        detailRaw &&
        detailRaw.toLowerCase() !== String(title).toLowerCase()
          ? detailRaw
          : null;
      return {
        title,
        code:
          ev.status &&
          String(ev.status).trim().toLowerCase() !== title.toLowerCase()
            ? String(ev.status).trim()
            : null,
        detail,
        location: ev.location || null,
        at: ev.at || null,
        hasDetails: Boolean(
          (detailRaw &&
            detailRaw.toLowerCase() !== String(title).toLowerCase()) ||
            ev.location ||
            (ev.status &&
              String(ev.status).trim().toLowerCase() !== title.toLowerCase())
        ),
      };
    });
    return dedupeTimelineEvents(mapped);
  }
  const milestones = [];
  if (order.deliveredAt) {
    milestones.push({
      title: "Delivered",
      code: null,
      detail: null,
      location: null,
      at: order.deliveredAt,
      hasDetails: false,
    });
  }
  if (order.outForDeliveryAt) {
    milestones.push({
      title: "Out for delivery",
      code: null,
      detail: null,
      location: null,
      at: order.outForDeliveryAt,
      hasDetails: false,
    });
  }
  if (order.shippedAt) {
    milestones.push({
      title: "Shipped",
      code: null,
      detail: null,
      location: null,
      at: order.shippedAt,
      hasDetails: false,
    });
  }
  return milestones;
}

const OrderDetailDrawer = ({ order: propOrder, isOpen, onClose }) => {
  const { addToast } = useStore();
  const [copiedId, setCopiedId] = useState(false);
  const [copiedAwb, setCopiedAwb] = useState(false);
  const [isZoomingImage, setIsZoomingImage] = useState(false);
  const [labelBusy, setLabelBusy] = useState(false);
  const [expandedTrackKey, setExpandedTrackKey] = useState(null);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const lastOrderRef = useRef(propOrder);
  if (propOrder) {
    lastOrderRef.current = propOrder;
  }
  const order = propOrder || lastOrderRef.current;

  useEffect(() => {
    setExpandedTrackKey(null);
    setTimelineOpen(false);
  }, [order?.orderNumber, order?.id, isOpen]);

  if (!order) return null;

  const labelAvailable = Boolean(
    order.labelAvailable || order.awbCode || order.trackingNumber
  );

  const handleCopyOrderNumber = () => {
    navigator.clipboard.writeText(order.orderNumber);
    setCopiedId(true);
    addToast({
      type: "info",
      title: "Order ID Copied",
      message: `${order.orderNumber} copied to clipboard.`,
    });
    setTimeout(() => setCopiedId(false), 2e3);
  };
  const handleCopyAwb = () => {
    const awb = order.awbCode || order.trackingNumber;
    if (!awb) return;
    navigator.clipboard.writeText(awb);
    setCopiedAwb(true);
    addToast({
      type: "info",
      title: "AWB Copied",
      message: `${awb} copied to clipboard.`,
    });
    setTimeout(() => setCopiedAwb(false), 2e3);
  };
  const handleDownloadPDF = () => {
    try {
      downloadOrderPDF(order);
      addToast({
        type: "success",
        title: "PDF Export Ready",
        message: `Saved ${order.orderNumber}_Details.pdf to your device.`,
      });
    } catch {
      addToast({
        type: "error",
        title: "Download Failed",
        message: "Could not generate PDF. Please try again.",
      });
    }
  };
  const handleDownloadCSV = () => {
    try {
      downloadOrderCSV(order);
      addToast({
        type: "success",
        title: "CSV Export Ready",
        message: `Saved ${order.orderNumber}_export.csv to your device.`,
      });
    } catch {
      addToast({
        type: "error",
        title: "Download Failed",
        message: "Could not generate CSV file.",
      });
    }
  };
  const handleDownloadShippingLabel = async () => {
    if (!labelAvailable) {
      addToast({
        type: "info",
        title: "Label not ready",
        message: "Shipping label is available after admin assigns an AWB.",
      });
      return;
    }
    setLabelBusy(true);
    try {
      await ordersService.downloadShippingLabel(order.orderNumber || order.id);
      addToast({
        type: "success",
        title: "Shipping label downloaded",
        message: `Custom label saved for ${order.orderNumber}.`,
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Label download failed",
        message: err?.message || "Could not download shipping label.",
      });
    } finally {
      setLabelBusy(false);
    }
  };
  const handleDownloadImage = async () => {
    addToast({
      type: "info",
      title: "Downloading Image",
      message: `Fetching full-res asset for ${order.item.productName}...`,
    });
    const ok = await downloadProductImage(
      order.item.image,
      `${order.orderNumber}_${order.item.sku}`,
    );
    if (ok) {
      addToast({
        type: "success",
        title: "Image Downloaded",
        message: "Product thumbnail saved to your downloads.",
      });
    }
  };
  const steps = [
    { key: "created", label: "Created", icon: Clock },
    { key: "pending", label: "Pending Approval", icon: Clock },
    { key: "approved", label: "Approved", icon: CheckCircle2 },
    { key: "shipped", label: "Shipped", icon: Truck },
    { key: "delivered", label: "Delivered", icon: PackageCheck },
  ];
  const statusOrderIndex = {
    pending: 1,
    approved: 2,
    shipped: 3,
    delivered: 4,
    rejected: -1,
    cancelled: -1,
  };
  const currentStepIdx = statusOrderIndex[order.status] ?? 1;
  const isRejected = order.status === "rejected";
  const isCancelled = order.status === "cancelled";
  return (
    <Drawer
      isOpen={isOpen && Boolean(propOrder)}
      onClose={onClose}
      title={`Order ${order.orderNumber}`}
      subtitle={`Submitted on ${formatDateTime(order.createdAt)}`}
      width="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Top Status & Quick Copy Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gradient-to-r from-brand-50 to-slate-50 rounded-2xl border border-brand-100">
          <div className="flex items-center gap-2">
            <span className="text-xs text-brand-800 font-mono font-bold">
              {order.orderNumber}
            </span>
            <button
              onClick={handleCopyOrderNumber}
              className="p-1 rounded-md text-brand-400 hover:text-brand-700 transition-colors"
              title="Copy ID"
            >
              {copiedId ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge status={order.status} />
          </div>
        </div>

        {/* Status Stepper / Timeline */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft">
          <h4 className="text-xs font-bold uppercase tracking-wider text-brand-600/80 mb-4 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
            Fulfillment Progress
          </h4>

          {isRejected ? (
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertOctagon className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">Order Rejected by Admin</p>
                <p className="mt-1 leading-relaxed">
                  Reason:{" "}
                  {order.rejectionReason ||
                    order.adminNote ||
                    "Item allocation declined by supplier."}
                </p>
              </div>
            </div>
          ) : isCancelled ? (
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs">
              <Ban className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold text-sm text-amber-900">Order Cancelled</p>
                <p className="mt-1 leading-relaxed text-amber-800/90">
                  {order.cancelReason ||
                    order.adminNote ||
                    (order.providerStatus
                      ? `Courier status: ${order.providerStatus}`
                      : "This order or its shipment was cancelled after it was accepted for fulfillment.")}
                </p>
              </div>
            </div>
          ) : (
            <div className="relative">
              {/* Stepper horizontal dots */}
              <div className="grid grid-cols-5 gap-1 text-center relative z-10">
                {steps.map((step, idx) => {
                  const isDone = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;
                  const Icon = step.icon;
                  return (
                    <div key={step.key} className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${isCurrent ? "bg-brand-600 text-white ring-4 ring-brand-100" : isDone ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400 border border-slate-200"}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span
                        className={`text-[10px] mt-2 font-medium leading-tight max-w-[65px] ${isCurrent ? "text-brand-600 font-bold" : isDone ? "text-slate-700" : "text-slate-400"}`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Connecting progress line */}
              <div className="absolute top-4 left-6 right-6 h-0.5 bg-slate-200 -z-0">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{
                    width: `${(Math.min(currentStepIdx, 4) / 4) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Stepper Timeline Logs */}
          <div className="mt-6 pt-4 border-t border-slate-100 space-y-2.5">
            <span className="text-[11px] font-semibold uppercase text-slate-400 tracking-wider">
              Activity History
            </span>
            {order.timeline.map((event, i) => (
              <div
                key={i}
                className="flex items-start justify-between text-xs py-1"
              >
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                  <span className="font-medium text-slate-800">
                    {event.label}
                  </span>
                  {event.note && (
                    <span className="text-slate-400 hidden sm:inline">
                      — {event.note}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 shrink-0 font-mono">
                  {formatDateTime(event.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Shipping / Tracking — real carrier status (read-only from shipmentInfo) */}
        {(() => {
          const awb = order.awbCode || order.trackingNumber;
          const shippingTimeline = buildShippingTimeline(order);
          const liveStatus =
            formatShippingStatusLabel(order.providerStatus) ||
            formatShippingStatusLabel(
              ["shipped", "delivered"].includes(order.status)
                ? order.orderStatusRaw || order.status
                : null
            ) ||
            (shippingTimeline[0]?.title ?? null);
          const hasTrackingSignal = Boolean(
            awb ||
              order.providerStatus ||
              order.shippedAt ||
              order.deliveredAt ||
              shippingTimeline.length
          );

          return (
            <div className="bg-white border border-blue-100 rounded-2xl p-5 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700/80 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-blue-600" />
                  Shipping & Tracking
                </h4>
                {liveStatus && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide bg-blue-50 text-blue-800 border border-blue-200/80">
                    <Truck className="w-3 h-3" />
                    {liveStatus}
                  </span>
                )}
              </div>

              {!hasTrackingSignal ? (
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-blue-50/50 border border-blue-100 text-slate-600">
                  <Package className="w-5 h-5 shrink-0 text-blue-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Tracking not available yet
                    </p>
                    <p className="text-xs mt-1 leading-relaxed text-slate-500">
                      AWB and live courier updates appear here after admin
                      assigns shipment and the carrier starts scanning.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-blue-50/40 border border-blue-100">
                      <span className="text-[10px] font-semibold uppercase text-blue-600/80 block mb-1">
                        AWB / Tracking No.
                      </span>
                      {awb ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900 truncate">
                            {awb}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyAwb}
                            className="p-1 rounded-md text-blue-400 hover:text-blue-700 transition-colors shrink-0"
                            title="Copy AWB"
                          >
                            {copiedAwb ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400 font-medium">
                          Pending assignment
                        </span>
                      )}
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/40 border border-emerald-100">
                      <span className="text-[10px] font-semibold uppercase text-emerald-700/80 block mb-1">
                        Courier
                      </span>
                      <span className="text-sm font-semibold text-slate-800">
                        {order.shippingCarrier ||
                          order.shippingProvider ||
                          "—"}
                      </span>
                      {order.estimatedDelivery && (
                        <p className="text-[11px] text-emerald-800/70 mt-1">
                          ETA: {String(order.estimatedDelivery)}
                        </p>
                      )}
                    </div>
                  </div>

                  {shippingTimeline.length > 0 ? (
                    <div
                      className={`rounded-xl overflow-hidden transition-colors ${
                        timelineOpen
                          ? "border-2 border-brand-400 bg-brand-50/30 shadow-sm"
                          : "border-2 border-brand-200 bg-gradient-to-r from-brand-50/80 to-blue-50/50"
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={timelineOpen}
                        onClick={() => {
                          setTimelineOpen((v) => {
                            const next = !v;
                            if (!next) setExpandedTrackKey(null);
                            return next;
                          });
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 text-left hover:bg-brand-50/80 active:bg-brand-100/50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                            Tracking timeline
                          </p>
                          <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                            {shippingTimeline[0]?.title || "Shipment updates"}
                            <span className="text-brand-600/80 font-medium">
                              {" "}
                              · {shippingTimeline.length} update
                              {shippingTimeline.length === 1 ? "" : "s"}
                            </span>
                          </p>
                          <p className="text-[11px] text-brand-600 font-medium mt-1">
                            {timelineOpen
                              ? "Tap to hide updates"
                              : "Tap to view full tracking history"}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 shrink-0 rounded-lg px-2.5 py-2 text-xs font-bold border transition-colors ${
                            timelineOpen
                              ? "bg-brand-600 text-white border-brand-600"
                              : "bg-white text-brand-700 border-brand-300 shadow-sm"
                          }`}
                        >
                          <span className="hidden xs:inline sm:inline">
                            {timelineOpen ? "Hide" : "View"}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              timelineOpen ? "rotate-180" : ""
                            }`}
                          />
                        </span>
                      </button>

                      {timelineOpen && (
                        <div className="px-3 pb-3 pt-1 border-t border-brand-200/80 bg-white">
                          <p className="text-[10px] text-brand-600/70 font-medium mb-2.5 px-0.5">
                            Tap a row for details
                          </p>
                          <ol className="relative space-y-2">
                            <div
                              className="absolute left-[15px] top-3 bottom-3 w-px bg-gradient-to-b from-brand-400 via-slate-200 to-slate-100"
                              aria-hidden
                            />
                            {shippingTimeline.map((ev, i) => {
                              const rowKey = `${ev.title}|${ev.at || i}|${i}`;
                              const isOpenRow = expandedTrackKey === rowKey;
                              const canExpand = Boolean(
                                ev.hasDetails ||
                                  ev.detail ||
                                  ev.location ||
                                  ev.code
                              );
                              return (
                                <li key={rowKey} className="relative pl-9">
                                  <span
                                    className={`absolute left-2 top-3.5 w-3 h-3 rounded-full border-2 shrink-0 z-10 ${
                                      i === 0
                                        ? "bg-brand-600 border-white shadow-[0_0_0_3px_rgba(79,70,229,0.25)]"
                                        : "bg-white border-slate-300"
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    disabled={!canExpand}
                                    onClick={() =>
                                      setExpandedTrackKey((prev) =>
                                        prev === rowKey ? null : rowKey
                                      )
                                    }
                                    className={`w-full text-left rounded-xl border px-3 py-2.5 transition-all ${
                                      i === 0
                                        ? "border-brand-200 bg-brand-50/60"
                                        : "border-slate-200/80 bg-white"
                                    } ${
                                      canExpand
                                        ? "hover:border-brand-300 hover:shadow-sm cursor-pointer"
                                        : "cursor-default"
                                    } ${isOpenRow ? "ring-2 ring-brand-100 border-brand-300" : ""}`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p
                                          className={`text-sm font-bold truncate ${
                                            i === 0
                                              ? "text-brand-800"
                                              : "text-slate-900"
                                          }`}
                                        >
                                          {ev.title}
                                        </p>
                                        {ev.at && (
                                          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                                            {formatDateTime(ev.at)}
                                          </p>
                                        )}
                                      </div>
                                      {canExpand && (
                                        <ChevronDown
                                          className={`w-4 h-4 shrink-0 text-slate-400 mt-0.5 transition-transform ${
                                            isOpenRow
                                              ? "rotate-180 text-brand-600"
                                              : ""
                                          }`}
                                        />
                                      )}
                                    </div>

                                    {isOpenRow && canExpand && (
                                      <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 space-y-1.5">
                                        {ev.code && (
                                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                            Code:{" "}
                                            <span className="text-slate-700 font-mono">
                                              {ev.code}
                                            </span>
                                          </p>
                                        )}
                                        {ev.detail && (
                                          <p className="text-xs text-slate-600 leading-relaxed">
                                            {ev.detail}
                                          </p>
                                        )}
                                        {ev.location && (
                                          <p className="text-[11px] text-slate-500 flex items-start gap-1">
                                            <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-brand-500" />
                                            <span>{ev.location}</span>
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Carrier scan history will show here once tracking updates
                      sync from the shipping partner.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* Product Details Card with Image Preview and Zoom */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Ordered Products (
              {
                (order.items && order.items.length > 0
                  ? order.items
                  : [order.item]
                ).length
              }
              )
            </h4>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadImage}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5 text-brand-600" />
                <span>Download Image</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {(order.items && order.items.length > 0
              ? order.items
              : [order.item]
            ).map((it, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/60"
              >
                {/* Thumbnail with zoom trigger */}
                <div
                  onClick={() => setIsZoomingImage(!isZoomingImage)}
                  className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 cursor-pointer group shrink-0"
                  title="Click to zoom image"
                >
                  <img
                    src={it.image}
                    alt={it.productName}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <ZoomIn className="w-4 h-4" />
                  </div>
                </div>

                {/* Product Meta */}
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-mono text-slate-400">
                    {it.sku}
                  </span>
                  <h5 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                    {it.productName}
                  </h5>
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-600">
                    <span>
                      Dropship Price:{" "}
                      <strong className="text-slate-900">
                        {formatCurrency(it.dropshipPrice)}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Qty:{" "}
                      <strong className="text-slate-900">{it.quantity}</strong>
                    </span>
                  </div>
                </div>

                {/* Total */}
                <div className="text-left sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 w-full sm:w-auto">
                  <span className="text-[10px] font-medium text-slate-400 uppercase">
                    Line Total
                  </span>
                  <p className="text-base font-extrabold text-brand-600">
                    {formatCurrency(it.total)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {order.items && order.items.length > 1 && (
            <div className="flex justify-between items-center pt-3 px-1 text-sm font-bold text-slate-900 border-t border-slate-100">
              <span className="text-slate-500 font-medium">
                Items Subtotal (
                {order.items.reduce((acc, i) => acc + i.quantity, 0)} units):
              </span>
              <span className="text-base text-brand-600 font-black">
                {formatCurrency(
                  order.items.reduce((acc, i) => acc + i.total, 0),
                )}
              </span>
            </div>
          )}

          {/* Expanded Image Zoom Modal / Box */}
          {isZoomingImage && (
            <div
              onClick={() => setIsZoomingImage(false)}
              className="mt-4 p-2 bg-slate-100 rounded-xl relative overflow-hidden group cursor-zoom-out"
            >
              <img
                src={order.item.image}
                alt={order.item.productName}
                className="w-full h-64 object-contain rounded-lg"
              />
              <p className="text-center text-xs text-slate-400 mt-1">
                Click anywhere to close preview
              </p>
            </div>
          )}
        </div>

        {/* Customer & Shipping 2-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Customer Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-brand-600" />
              Customer Information
            </h4>
            <div className="space-y-1.5 text-xs">
              <p className="text-sm font-semibold text-slate-800">
                {order.customer.name}
              </p>
              <p className="text-slate-500">Email: {order.customer.email}</p>
              <p className="text-slate-500">Phone: {order.customer.phone}</p>
            </div>
          </div>

          {/* Shipping Address Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brand-600" />
              Shipping Destination
            </h4>
            <div className="text-xs text-slate-600 space-y-1 leading-relaxed">
              <p className="font-semibold text-slate-800">
                {order.shippingAddress.line1}
              </p>
              {order.shippingAddress.line2 && (
                <p>{order.shippingAddress.line2}</p>
              )}
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                {order.shippingAddress.postalCode}
              </p>
              <p className="font-medium text-slate-500">
                {order.shippingAddress.country}
              </p>
            </div>
          </div>
        </div>

        {/* Dropship Courier Route & Quote Details */}
        {(order.shippingCharges !== void 0 ||
          order.shippingPaymentMode ||
          order.shippingProvider) && (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-brand-600" />
                Courier Route & Fulfillment
              </h4>
              {order.shippingPaymentMode && (
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${order.shippingPaymentMode === "cod" ? "bg-amber-100 text-amber-800" : "bg-brand-100 text-brand-800"}`}
                >
                  {order.shippingPaymentMode === "cod"
                    ? "Cash on Delivery (COD)"
                    : "Prepaid Shipping"}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">
                  Shipping Charges
                </span>
                <span className="font-bold text-slate-900">
                  {order.shippingCharges !== void 0
                    ? formatCurrency(order.shippingCharges)
                    : "\u20B90.00"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">
                  Est. Delivery SLA
                </span>
                <span className="font-medium text-slate-800">
                  {order.estimatedDeliveryDays
                    ? `${order.estimatedDeliveryDays} Days`
                    : "3\u20135 Days"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">
                  Carrier Partner
                </span>
                <span className="font-medium text-slate-800 uppercase">
                  {order.shippingProvider || "Shiprocket"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">
                  Origin Warehouse
                </span>
                <span className="font-mono font-semibold text-slate-800">
                  {order.warehousePincode || "560001"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tracking & Admin Notes */}
        {(order.adminNote || order.notes || order.trackingNumber) && (
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Logistics & Remarks
            </h4>

            {order.trackingNumber && (
              <div className="flex items-center justify-between text-xs bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 font-medium">
                  Tracking Code:
                </span>
                <span className="font-mono font-bold text-brand-600">
                  {order.trackingNumber} ({order.shippingCarrier || "Ground"})
                </span>
              </div>
            )}

            {order.adminNote && (
              <div className="text-xs">
                <span className="font-semibold text-slate-700">
                  Admin Note:
                </span>{" "}
                <span className="text-slate-500">{order.adminNote}</span>
              </div>
            )}

            {order.notes && (
              <div className="text-xs">
                <span className="font-semibold text-slate-700">
                  Seller Instructions:
                </span>{" "}
                <span className="text-slate-500">{order.notes}</span>
              </div>
            )}
          </div>
        )}

        {/* Download Actions */}
        <div className="pt-2 border-t border-slate-200 space-y-3">
          <button
            type="button"
            onClick={handleDownloadShippingLabel}
            disabled={labelBusy || !labelAvailable}
            title={
              labelAvailable
                ? "Download custom branded shipping label"
                : "Available after AWB is assigned by admin"
            }
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-black active:bg-black/90 text-white font-semibold shadow-soft flex items-center justify-center gap-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {labelBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Tag className="w-4 h-4" />
            )}
            <span>
              {labelBusy
                ? "Preparing label…"
                : labelAvailable
                  ? "Download Shipping Label"
                  : "Shipping Label (AWB pending)"}
            </span>
          </button>
          {!labelAvailable ? (
            <p className="text-[11px] text-slate-500 -mt-1">
              Custom shipping label unlocks once admin ships the order and an AWB is assigned.
            </p>
          ) : null}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="flex-1 py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white font-semibold shadow-soft flex items-center justify-center gap-2 text-xs transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Download PDF Details</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCSV}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold flex items-center justify-center gap-2 text-xs transition-colors"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>
    </Drawer>
  );
};
export { OrderDetailDrawer };
