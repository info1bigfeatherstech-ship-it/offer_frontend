import React, { useMemo, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  useDecideAdminReturnRequestMutation,
  useGetAdminReturnRequestDetailQuery,
  useGetAdminReturnRequestsQuery,
  useInitiateAdminReturnRefundMutation,
  useGrantAdminReturnCreditPointsMutation,
  useAdminReturnReversePickupRetryMutation,
  useAdminReturnReversePickupSyncMutation,
  useAdminReturnReversePickupInitiateMutation,
  useGetAdminReturnChatQuery,
  useSendAdminReturnChatMessageMutation,
  useCloseAdminReturnChatSessionMutation,
} from "../../ADMIN_REDUX_MANAGEMENT/order_management/adminOrdersApi";

function fmtDate(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export default function ReturnsRefundsTab() {
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [status, setStatus] = useState("");
  const [rejectReason, setRejectReason] = useState("");

  const { data, isLoading, error, refetch } = useGetAdminReturnRequestsQuery({
    page: 1,
    limit: 50,
    status: status || undefined,
  });
  const detail = useGetAdminReturnRequestDetailQuery(selectedOrderId, { skip: !selectedOrderId });
  const [decideReturn, decideState] = useDecideAdminReturnRequestMutation();
  const [initiateRefund, refundState] = useInitiateAdminReturnRefundMutation();
  const [grantCreditPoints, creditState] = useGrantAdminReturnCreditPointsMutation();
  const [creditAmountInput, setCreditAmountInput] = useState("");
  const [creditNoteInput, setCreditNoteInput] = useState("");

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const chatEndRef = useRef(null);

  const { data: chatData } = useGetAdminReturnChatQuery(selectedOrderId, {
    skip: !isChatOpen || !selectedOrderId,
    pollingInterval: 4000,
  });

  const [sendChatMessage, sendChatState] = useSendAdminReturnChatMessageMutation();
  const [closeChatSession, closeChatState] = useCloseAdminReturnChatSessionMutation();

  const handleSendAdminChatMessage = async (e) => {
    e.preventDefault();
    if (!chatMessage.trim() || !selectedOrderId) return;
    try {
      await sendChatMessage({ orderId: selectedOrderId, message: chatMessage }).unwrap();
      setChatMessage("");
    } catch (err) {
      alert(err.data?.message || err.message || "Failed to send message");
    }
  };

  const handleCloseChatSession = async () => {
    if (!selectedOrderId) return;
    const ok = window.confirm(
      "Close this support chat session? Customer and admin will both be unable to send new messages. Past messages stay visible."
    );
    if (!ok) return;
    try {
      await closeChatSession(selectedOrderId).unwrap();
    } catch (err) {
      alert(err.data?.message || err.message || "Failed to close chat session");
    }
  };

  useEffect(() => {
    if (isChatOpen && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatData?.chat, isChatOpen]);

  useEffect(() => {
    setIsChatOpen(false);
    setChatMessage("");
  }, [selectedOrderId]);

  const rows = data?.data || [];
  const selected = detail.data?.order || null;
  const settlementOptions = detail.data?.settlementOptions || null;
  const creditEligible = settlementOptions?.creditPointsEligible || null;
  const settlementType = selected?.returnInfo?.settlementType || null;

  useEffect(() => {
    if (creditEligible?.maxPoints != null) {
      setCreditAmountInput(String(creditEligible.maxPoints));
    } else {
      setCreditAmountInput("");
    }
    setCreditNoteInput("");
  }, [selectedOrderId, creditEligible?.maxPoints]);

  const adminUnreadCount = isChatOpen
    ? 0
    : selected?.returnInfo?.chat?.filter(
        (msg) =>
          msg.sender === "user" &&
          (!selected.returnInfo.adminLastRead ||
            new Date(msg.createdAt) > new Date(selected.returnInfo.adminLastRead))
      ).length || 0;
  const proofs = Array.isArray(selected?.returnInfo?.proofs) ? selected.returnInfo.proofs : [];
  const canApprove = String(selected?.returnInfo?.status || "").toLowerCase() === "requested";
  const retSt = String(selected?.returnInfo?.status || "").toLowerCase();
  const eligibleForSettle = ["refund_pending", "received", "qc_passed"].includes(retSt);
  const canRefund = settlementOptions
    ? Boolean(settlementOptions.canRefund)
    : eligibleForSettle && !settlementType;
  const canGrantCreditPoints = settlementOptions
    ? Boolean(settlementOptions.canGrantCreditPoints)
    : eligibleForSettle && !settlementType;
  const hasReverseCreated = Boolean(
    selected?.returnInfo?.reverseShipmentId ||
      selected?.returnInfo?.reverseShiprocketOrderId ||
      selected?.returnInfo?.reverseAwbCode ||
      selected?.returnInfo?.reverseTrackingNumber
  );
  const hasReverseAwb = Boolean(
    selected?.returnInfo?.reverseAwbCode || selected?.returnInfo?.reverseTrackingNumber
  );
  const reverseChannelOrderId = hasReverseCreated
    ? selected?.returnInfo?.reverseChannelOrderId ||
      (selected?.orderId ? `${selected.orderId}-RET` : null)
    : null;
  // Retry only when create failed or approved with no Shiprocket return yet (avoid duplicates).
  const canRetryReverse =
    retSt === "approval_failed" || (retSt === "approved" && !hasReverseCreated);
  const canSyncReverse =
    Boolean(selectedOrderId) &&
    !["requested", "rejected"].includes(retSt) &&
    (hasReverseCreated || retSt === "approved" || retSt === "approval_failed");
  const canInitiateReverse =
    hasReverseCreated &&
    !hasReverseAwb &&
    ["approved", "approval_failed", "reverse_pickup_created", "pickup_in_progress"].includes(retSt);

  const [retryReverse, retryReverseState] = useAdminReturnReversePickupRetryMutation();
  const [syncReverse, syncReverseState] = useAdminReturnReversePickupSyncMutation();
  const [initiateReverse, initiateReverseState] = useAdminReturnReversePickupInitiateMutation();
  const topError = useMemo(
    () =>
      error?.data?.message ||
      detail.error?.data?.message ||
      decideState.error?.data?.message ||
      refundState.error?.data?.message ||
      retryReverseState.error?.data?.message ||
      syncReverseState.error?.data?.message ||
      initiateReverseState.error?.data?.message ||
      closeChatState.error?.data?.message ||
      null,
    [
      error,
      detail.error,
      decideState.error,
      refundState.error,
      retryReverseState.error,
      syncReverseState.error,
      initiateReverseState.error,
      closeChatState.error,
    ]
  );

  return (
    <div className="p-4 bg-[#F8FAFC] min-h-screen space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-black text-slate-900">Returns & Refunds</h2>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="border border-slate-200 bg-white rounded-lg px-3 py-2 text-xs"
          >
            <option value="">All statuses</option>
            <option value="requested">Requested</option>
            <option value="approved">Approved</option>
            <option value="pickup_in_progress">Pickup in progress</option>
            <option value="in_transit_to_warehouse">In transit to warehouse</option>
            <option value="approval_failed">Approval failed</option>
            <option value="refund_pending">Refund pending</option>
            <option value="refunded">Refunded</option>
            <option value="credit_points_granted">Credit points granted</option>
            <option value="rejected">Rejected</option>
          </select>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
          >
            Refresh
          </button>
        </div>
      </div>

      {topError && <p className="text-xs text-red-600 font-semibold">{topError}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-1 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 text-xs font-black uppercase tracking-widest text-slate-500">
            Requests
          </div>
          <div className="max-h-[70vh] overflow-auto divide-y divide-slate-100">
            {isLoading && <p className="p-4 text-sm text-slate-500">Loading requests...</p>}
            {!isLoading && rows.length === 0 && <p className="p-4 text-sm text-slate-500">No return requests found.</p>}
            {rows.map((r) => (
              <button
                type="button"
                key={r.orderId}
                onClick={() => setSelectedOrderId(r.orderId)}
                className={`w-full text-left px-4 py-3 hover:bg-slate-50 ${selectedOrderId === r.orderId ? "bg-blue-50" : ""}`}
              >
                <p className="text-sm font-semibold text-slate-900">{r.orderId}</p>
                <p className="text-xs text-slate-500 mt-1">{r.customerName || "Customer"} · {r.customerPhone || "—"}</p>
                <p className="text-[11px] mt-1 text-slate-600">
                  {r.returnInfo?.reasonType || "—"} · {r.returnInfo?.status || "—"}
                  {r.returnInfo?.reverseProviderStatus
                    ? ` · ${r.returnInfo.reverseProviderStatus}`
                    : ""}
                </p>
                {r.returnInfo?.settlementType && (
                  <p className="text-[10px] mt-1 font-bold text-emerald-700">
                    Settled: {r.returnInfo.settlementType === "credit_points"
                      ? `Credit Points (${r.returnInfo.creditPointsAmount ?? 0} pts)`
                      : `Refund (₹${r.returnInfo.refundAmount ?? 0})`}
                  </p>
                )}
                {(r.returnInfo?.reverseShipmentId ||
                  r.returnInfo?.reverseShiprocketOrderId ||
                  r.returnInfo?.reverseAwbCode ||
                  r.returnInfo?.reverseTrackingNumber) && (
                  <p className="text-[10px] mt-1 text-indigo-700 font-semibold truncate">
                    SR: {r.returnInfo?.reverseChannelOrderId || `${r.orderId}-RET`}
                    {r.returnInfo?.reverseAwbCode
                      ? ` · AWB ${r.returnInfo.reverseAwbCode}`
                      : r.returnInfo?.reverseShiprocketOrderId || r.returnInfo?.reverseShipmentId
                        ? ` · #${r.returnInfo?.reverseShiprocketOrderId || r.returnInfo?.reverseShipmentId}`
                        : ""}
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-4">
          {!selectedOrderId && <p className="text-sm text-slate-500">Select a request to view details.</p>}
          {selectedOrderId && detail.isLoading && <p className="text-sm text-slate-500">Loading request detail...</p>}
          {selected && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-slate-900">{selected.orderId}</h3>
                  <p className="text-xs text-slate-500">
                    Requested: {fmtDate(selected.returnInfo?.requestedAt)} · Status: {selected.returnInfo?.status || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {selected?.returnInfo?.requestedAt && (
                    <div className="relative inline-block">
                      <button
                        type="button"
                        onClick={() => setIsChatOpen(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-xs font-semibold rounded-lg bg-white hover:bg-slate-50 transition-colors shadow-xs cursor-pointer text-slate-700"
                      >
                        💬 Chat with Customer
                      </button>
                      {adminUnreadCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                          <span className="animate-bounce relative inline-flex rounded-full h-4 w-4 bg-red-500 text-[9px] font-bold text-white items-center justify-center">
                            {adminUnreadCount}
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                  {selected?.returnInfo?.requestedAt &&
                    (selected.returnInfo.isChatActive !== false && !selected.returnInfo.chatClosedAt) && (
                    <button
                      type="button"
                      onClick={handleCloseChatSession}
                      disabled={closeChatState.isLoading}
                      className="px-3 py-1.5 border border-red-200 text-xs font-semibold rounded-lg bg-red-50 text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {closeChatState.isLoading ? "Closing…" : "Close chat session"}
                    </button>
                  )}
                  {selected?.returnInfo?.chatClosedAt && (
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1.5 rounded bg-slate-200 text-slate-600">
                      Chat closed
                    </span>
                  )}
                  <span className="text-xs px-2 py-1.5 rounded bg-slate-100 text-slate-700 font-semibold">
                    Payment: {selected.paymentStatus || "—"}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                <p><span className="font-semibold">Reason:</span> {selected.returnInfo?.reasonType || "—"}</p>
                <p className="mt-1"><span className="font-semibold">Message:</span> {selected.returnInfo?.reasonMessage || "—"}</p>
                {selected.returnInfo?.decisionReason && (
                  <p className="mt-1 text-red-600">
                    <span className="font-semibold">Decision Note:</span> {selected.returnInfo.decisionReason}
                  </p>
                )}
                <p className="mt-1"><span className="font-semibold">Reverse status:</span> {selected.returnInfo?.reverseProviderStatus || "—"}</p>
                <p className="mt-1"><span className="font-semibold">Last sync:</span> {fmtDate(selected.returnInfo?.reverseLastSyncAt)}</p>
                {hasReverseCreated && (
                  <div className="mt-3 pt-3 border-t border-slate-200 space-y-1 text-xs text-slate-700">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Shiprocket return</p>
                    <p><span className="font-semibold">Return order id:</span> {reverseChannelOrderId || "—"}</p>
                    <p><span className="font-semibold">Shiprocket order id:</span> {selected.returnInfo?.reverseShiprocketOrderId || "—"}</p>
                    <p><span className="font-semibold">Reverse shipment id:</span> {selected.returnInfo?.reverseShipmentId || "—"}</p>
                    <p><span className="font-semibold">Reverse AWB:</span> {selected.returnInfo?.reverseAwbCode || selected.returnInfo?.reverseTrackingNumber || "—"}</p>
                    <p><span className="font-semibold">Courier:</span> {selected.returnInfo?.reverseCourier || "—"}</p>
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2">Proofs</p>
                {proofs.length === 0 ? (
                  <p className="text-sm text-slate-500">No proofs uploaded.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {proofs.map((proof, idx) => (
                      <div key={`${proof.url}-${idx}`} className="rounded-lg border border-slate-100 p-2">
                        {proof.kind === "video" ? (
                          <video src={proof.url} controls className="w-full rounded" />
                        ) : (
                          <img src={proof.url} alt="return proof" className="w-full rounded object-cover max-h-56" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {canApprove && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">Review action</p>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason (required for rejection, optional for approval notes)"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none"
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={decideState.isLoading}
                      onClick={async () => {
                        await decideReturn({
                          orderId: selected.orderId,
                          decision: "approve",
                          decisionReason: rejectReason || undefined,
                        });
                        setRejectReason("");
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={decideState.isLoading}
                      onClick={async () => {
                        if (!rejectReason.trim()) return;
                        await decideReturn({
                          orderId: selected.orderId,
                          decision: "reject",
                          decisionReason: rejectReason,
                        });
                        setRejectReason("");
                      }}
                      className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {(canRetryReverse || canSyncReverse || canInitiateReverse || selected.returnInfo?.reverseLastError) && (
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">
                    Reverse pickup (Shiprocket)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {canInitiateReverse && (
                      <button
                        type="button"
                        disabled={initiateReverseState.isLoading}
                        onClick={async () => {
                          const ok = window.confirm(
                            "Assign return AWB on Shiprocket (same as panel Initiate Return)?"
                          );
                          if (!ok) return;
                          await initiateReverse({ orderId: selected.orderId });
                        }}
                        className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {initiateReverseState.isLoading ? "Initiating…" : "Initiate reverse (assign AWB)"}
                      </button>
                    )}
                    {canSyncReverse && (
                      <button
                        type="button"
                        disabled={syncReverseState.isLoading}
                        onClick={async () => {
                          await syncReverse({ orderId: selected.orderId });
                        }}
                        className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {syncReverseState.isLoading ? "Syncing…" : "Sync reverse status"}
                      </button>
                    )}
                    {canRetryReverse && (
                      <button
                        type="button"
                        disabled={retryReverseState.isLoading}
                        onClick={async () => {
                          const ok = window.confirm(
                            "Create reverse pickup on Shiprocket? Only use when create previously failed."
                          );
                          if (!ok) return;
                          await retryReverse({ orderId: selected.orderId });
                        }}
                        className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {retryReverseState.isLoading ? "Retrying…" : "Retry reverse pickup"}
                      </button>
                    )}
                  </div>
                  {canInitiateReverse && (
                    <p className="text-[11px] text-amber-700 font-semibold">
                      Return exists on Shiprocket but AWB is pending — use Initiate reverse (not Retry).
                    </p>
                  )}
                  {selected.returnInfo?.reverseLastError && (
                    <p className="text-xs text-red-600">Last error: {selected.returnInfo.reverseLastError}</p>
                  )}
                </div>
              )}

              {(canRefund || canGrantCreditPoints || settlementType) && (
                <div className="border-t border-slate-100 pt-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">
                      Return Settlement (Refund OR Credit Points)
                    </p>
                    {settlementType && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Settled via {settlementType === "credit_points" ? "Credit Points" : "Refund"}
                      </span>
                    )}
                  </div>

                  {!settlementType && (
                    <p className="text-[11px] font-semibold text-slate-500">
                      Return is at warehouse. Choose one settlement option after QC (cannot be combined).
                    </p>
                  )}

                  {creditState.error && (
                    <p className="text-xs text-red-600 font-semibold">
                      {creditState.error?.data?.message || creditState.error?.message || "Failed to grant credit points"}
                    </p>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Option 1: Grant Credit Points */}
                    <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                      <p className="text-xs font-bold text-emerald-900">Grant Credit Points (Store Credit)</p>
                      {creditEligible && (
                        <p className="text-[11px] text-emerald-800">
                          Max eligible: <strong>{creditEligible.maxPoints} pts</strong> (₹{creditEligible.maxInr})
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          min={1}
                          max={creditEligible?.maxPoints || undefined}
                          disabled={!canGrantCreditPoints || creditState.isLoading}
                          value={creditAmountInput}
                          onChange={(e) => setCreditAmountInput(e.target.value)}
                          placeholder="Amount (₹ / pts)"
                          className="w-32 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-xs font-semibold disabled:opacity-50"
                        />
                        <input
                          type="text"
                          disabled={!canGrantCreditPoints || creditState.isLoading}
                          value={creditNoteInput}
                          onChange={(e) => setCreditNoteInput(e.target.value)}
                          placeholder="Optional note"
                          className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-xs disabled:opacity-50"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={!canGrantCreditPoints || creditState.isLoading}
                        onClick={async () => {
                          const maxPts = Number(creditEligible?.maxPoints ?? 0);
                          const amt = creditAmountInput ? Number(creditAmountInput) : maxPts;
                          if (maxPts > 0 && amt > maxPts) {
                            alert(`Amount cannot exceed max eligible (${maxPts} pts).`);
                            return;
                          }
                          const ok = window.confirm(
                            `Grant ${amt || maxPts} Credit Points to this customer? Refund will be disabled afterwards.`
                          );
                          if (!ok) return;
                          await grantCreditPoints({
                            orderId: selected.orderId,
                            amountInr: creditAmountInput ? Number(creditAmountInput) : undefined,
                            note: creditNoteInput.trim() || undefined,
                          });
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {creditState.isLoading ? "Granting..." : "Grant Credit Points"}
                      </button>
                    </div>

                    {/* Option 2: Refund */}
                    <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-900">Online Refund</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Refund the online amount paid back to the original payment method.
                        </p>
                      </div>
                      <div>
                        <button
                          type="button"
                          disabled={!canRefund || refundState.isLoading}
                          onClick={async () => {
                            const ok = window.confirm(
                              "Initiate refund of the online amount paid for this return? This cannot be undone from here."
                            );
                            if (!ok) return;
                            await initiateRefund({ orderId: selected.orderId });
                          }}
                          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {refundState.isLoading ? "Initiating..." : "Refund"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ADMIN RETURN CHAT DRAWER */}
      {isChatOpen && selected && createPortal(
        <>
          <style>{`
            @keyframes slideInRight {
              from { transform: translateX(100%); }
              to { transform: translateX(0); }
            }
            .animate-slideInRight {
              animation: slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
          `}</style>

          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs z-[9998] transition-opacity"
            onClick={() => setIsChatOpen(false)}
          />

          {/* Chat Drawer */}
          <div className="fixed inset-y-0 right-0 z-[9999] w-full sm:w-[450px] bg-white shadow-2xl flex flex-col animate-slideInRight">
            {/* Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                  Support Chat (Admin)
                </h3>
                <p className="text-[10px] text-slate-500 font-mono mt-0.5 font-bold">
                  Order: {selected.orderId}
                </p>
              </div>
              <button
                onClick={() => setIsChatOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-200 transition-colors text-slate-500 hover:text-slate-800 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {selected.returnInfo?.requestedAt && (() => {
                const isChatActive =
                  chatData?.isChatActive !== undefined
                    ? Boolean(chatData.isChatActive)
                    : selected.returnInfo.isChatActive !== undefined
                      ? Boolean(selected.returnInfo.isChatActive)
                      : !selected.returnInfo.chatClosedAt;

                if (!isChatActive) {
                  return (
                    <div className="bg-red-50 border border-red-100 rounded-lg p-2.5 text-center text-[11px] text-red-700 font-medium">
                      Chat session closed. Messaging locked for customer and admin.
                    </div>
                  );
                }

                return (
                  <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-2.5 text-center text-[11px] text-emerald-800 font-medium flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span>Support chat is active (no auto-expiry).</span>
                    <button
                      type="button"
                      onClick={handleCloseChatSession}
                      disabled={closeChatState.isLoading}
                      className="shrink-0 px-2.5 py-1 rounded-md bg-red-600 text-white text-[10px] font-bold uppercase tracking-wide hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    >
                      {closeChatState.isLoading ? "Closing…" : "Close session"}
                    </button>
                  </div>
                );
              })()}

              {(!chatData?.chat || chatData.chat.length === 0) ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 py-10">
                  <p className="text-xs font-medium">No messages yet.</p>
                </div>
              ) : (
                chatData.chat.map((msg, idx) => {
                  const isMe = msg.sender === "admin";
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-[20px] px-3.5 py-2 text-xs leading-relaxed ${
                          isMe
                            ? "bg-slate-900 text-white rounded-br-none"
                            : "bg-white text-slate-800 border border-slate-100 rounded-bl-none shadow-xs"
                        }`}
                      >
                        {msg.message}
                      </div>
                      <span className="text-[9px] text-slate-400 mt-1 px-1">
                        {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Footer Input — locked when session closed by admin */}
            {(() => {
              const isChatActive =
                chatData?.isChatActive !== undefined
                  ? Boolean(chatData.isChatActive)
                  : selected.returnInfo?.isChatActive !== undefined
                    ? Boolean(selected.returnInfo.isChatActive)
                    : !selected.returnInfo?.chatClosedAt;

              if (!isChatActive) {
                return (
                  <div className="p-4 border-t border-slate-100 bg-slate-100 text-center text-xs font-semibold text-slate-500">
                    Chat session closed — messaging disabled on both sides
                  </div>
                );
              }

              return (
                <form onSubmit={handleSendAdminChatMessage} className="p-3 border-t border-slate-100 flex gap-2 items-center bg-white">
                  <input
                    type="text"
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    placeholder="Type a response..."
                    className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:outline-hidden focus:border-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={!chatMessage.trim() || sendChatState.isLoading}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer text-xs font-bold"
                  >
                    Send
                  </button>
                </form>
              );
            })()}
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

