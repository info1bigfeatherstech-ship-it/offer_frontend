import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Loader2, MessageCircle } from "lucide-react";
import { listDropshipperAccounts } from "../../../../SERVICES/adminDropshipperApi";
import { ListPager, SearchRow, StatusPill } from "./dropshipperUi";
import {
  apiErrorMessage,
  formatDate,
  labelize,
} from "./dropshipperFormat";
import DropshipperPartnerDetail from "./DropshipperPartnerDetail";

const LIMIT = 20;
const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "pending_otp", label: "Awaiting activation" },
  { id: "active", label: "Active" },
  { id: "expired", label: "Expired" },
  { id: "suspended", label: "Suspended" },
  { id: "rejected", label: "Rejected" },
];

function warnReasonLine(warnings) {
  const list = Array.isArray(warnings) ? warnings : [];
  const bits = [];
  for (const w of list) {
    if (w?.type === "subscription_expiring") {
      const days = Number(w.daysLeft);
      if (Number.isFinite(days) && days === 0) bits.push("Expires today");
      else if (Number.isFinite(days) && days > 0) {
        bits.push(`Expires in ${days}d`);
      } else bits.push("Expiring soon");
    }
    if (w?.type === "min_orders_short") {
      const placed = Number(w.ordersThisMonth);
      const min = Number(w.minOrdersPerMonth);
      if (Number.isFinite(placed) && Number.isFinite(min)) {
        bits.push(`Min orders ${placed}/${min}`);
      } else {
        bits.push("Min orders short");
      }
    }
  }
  return bits.join(" · ");
}

export default function AccountsTab() {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [detailId, setDetailId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: LIMIT };
      if (status !== "all") params.status = status;
      if (search) params.q = search;
      const data = await listDropshipperAccounts(params);
      setRows(data?.accounts || []);
      setPagination(data?.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      setRows([]);
      toast.error(apiErrorMessage(err, "Could not load dropshipper accounts"));
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Dropshipper accounts</h3>
        <p className="mt-1 text-sm text-gray-500">
          Find a partner, warn on WhatsApp if needed, or open analytics.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setStatus(item.id);
              setPage(1);
            }}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              status === item.id
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <SearchRow
        value={searchInput}
        onChange={setSearchInput}
        placeholder="Search name, email, phone, or business"
        onSubmit={() => {
          setPage(1);
          setSearch(searchInput.trim());
        }}
        onClear={() => {
          setSearchInput("");
          setSearch("");
          setPage(1);
        }}
      />

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                <th className="px-4 py-2.5 font-semibold">Partner</th>
                <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Ends</th>
                <th className="px-4 py-2.5 font-semibold min-w-[14rem]">WhatsApp</th>
                <th className="px-4 py-2.5 font-semibold text-right"> </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-gray-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-sm text-gray-500">
                    No accounts match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const warnings = Array.isArray(row.subscriptionWarnings)
                    ? row.subscriptionWarnings
                    : [];
                  const reason = warnReasonLine(warnings);
                  const contact = [row.email, row.phone].filter(Boolean).join(" · ");

                  return (
                    <tr key={row.id} className="border-b border-gray-50 last:border-0">
                      <td className="px-4 py-3 align-middle">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-gray-900">
                            {row.fullName || "—"}
                          </p>
                          <StatusPill status={row.status}>
                            {labelize(row.status)}
                          </StatusPill>
                        </div>
                        {contact ? (
                          <p className="mt-0.5 text-xs text-gray-500">{contact}</p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <p className="text-sm text-gray-800">
                          {row.subscriptionExpiresAt
                            ? formatDate(row.subscriptionExpiresAt)
                            : "—"}
                        </p>
                        {!row.subscriptionActive && row.status === "active" ? (
                          <p className="mt-0.5 text-[11px] text-gray-400">
                            Not in force
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 align-middle">
                        {reason && row.whatsappWarnUrl ? (
                          <a
                            href={row.whatsappWarnUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Warn on WhatsApp — ${reason}`}
                            className="inline-flex max-w-[16rem] items-start gap-2 text-left hover:opacity-90"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                              <MessageCircle size={14} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[11px] font-semibold text-emerald-800">
                                Warn partner
                              </span>
                              <span className="block text-xs leading-snug text-gray-600">
                                {reason}
                              </span>
                            </span>
                          </a>
                        ) : reason ? (
                          <div className="inline-flex max-w-[16rem] items-start gap-2">
                            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-500">
                              <MessageCircle size={14} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[11px] font-semibold text-gray-600">
                                Needs warn
                              </span>
                              <span className="block text-xs leading-snug text-gray-500">
                                {reason}
                              </span>
                              <span className="block text-[10px] text-gray-400">
                                No WhatsApp number
                              </span>
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 align-middle text-right">
                        <button
                          type="button"
                          onClick={() => setDetailId(row.id)}
                          className="inline-flex h-8 items-center rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                        >
                          Analytics
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <ListPager
          page={page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          disabled={loading}
          onChange={setPage}
        />
      </div>

      {detailId ? (
        <DropshipperPartnerDetail
          dropshipperId={detailId}
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </div>
  );
}
