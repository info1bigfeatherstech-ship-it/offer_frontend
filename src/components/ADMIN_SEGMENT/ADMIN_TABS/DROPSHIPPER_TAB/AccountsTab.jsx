import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Loader2 } from "lucide-react";
import { listDropshipperAccounts } from "../../../../SERVICES/adminDropshipperApi";
import { ListPager, SearchRow, StatusPill } from "./dropshipperUi";
import {
  apiErrorMessage,
  formatDateTime,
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
          Open a partner for full analytics — orders, dates, statuses, and sales.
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
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-gray-200 bg-white text-gray-600"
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

      <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-4 py-3">Partner</th>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Subscription</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-gray-500">
                    No accounts match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-t border-gray-100">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{row.fullName}</p>
                      <p className="text-xs text-gray-500">{row.email}</p>
                      <p className="text-xs text-gray-500">{row.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{row.businessName || "—"}</td>
                    <td className="px-4 py-3">
                      <StatusPill status={row.status}>{labelize(row.status)}</StatusPill>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {row.subscriptionActive ? "Active" : "Not active"}
                      <p>{formatDateTime(row.subscriptionExpiresAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {formatDateTime(row.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailId(row.id)}
                        className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        Open analytics
                      </button>
                    </td>
                  </tr>
                ))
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
