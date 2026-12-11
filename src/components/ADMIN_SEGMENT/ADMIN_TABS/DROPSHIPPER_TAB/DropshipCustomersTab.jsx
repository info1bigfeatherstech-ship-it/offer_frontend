import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Loader2, RefreshCw, Users, MapPin } from "lucide-react";
import {
  listDropshipperAccounts,
  listDropshipperCustomers,
} from "../../../../SERVICES/adminDropshipperApi";
import { ListPager } from "./dropshipperUi";
import {
  apiErrorMessage,
  formatDateTime,
  formatInr,
  partnerDisplayName,
} from "./dropshipperFormat";
import DropshipperPartnerDetail from "./DropshipperPartnerDetail";

const LIMIT = 20;

/**
 * Admin CRM: end-customers of dropship partners (not buried only inside orders).
 */
export default function DropshipCustomersTab() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const [partners, setPartners] = useState([]);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await listDropshipperAccounts({ page: 1, limit: 200, status: "active" });
        if (!cancelled) setPartners(Array.isArray(data?.accounts) ? data.accounts : []);
      } catch {
        if (!cancelled) setPartners([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: LIMIT };
      if (search) params.q = search;
      if (partnerId) params.dropshipperId = partnerId;
      const data = await listDropshipperCustomers(params);
      setRows(Array.isArray(data?.customers) ? data.customers : []);
      setPagination(data?.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      setRows([]);
      toast.error(apiErrorMessage(err, "Could not load dropship customers"));
    } finally {
      setLoading(false);
    }
  }, [page, partnerId, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Dropship customers</h3>
          <p className="mt-1 text-sm text-gray-500">
            End-customer CRM per partner — name, phone, email, address, orders &amp; sales.
            Filter by dropshipper to audit one partner&apos;s book.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <label className="text-xs font-semibold text-gray-600">
          Dropshipper
          <select
            value={partnerId}
            onChange={(e) => {
              setPartnerId(e.target.value);
              setPage(1);
            }}
            className="mt-1 block min-w-[220px] rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="">All partners</option>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {partnerDisplayName(p, p.email || p.id)}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[240px] flex-1 text-xs font-semibold text-gray-600">
          Search customers
          <div className="mt-1 flex gap-2">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setPage(1);
                  setSearch(searchInput.trim());
                }
              }}
              placeholder="Name, phone, email, city…"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-bold text-white hover:bg-black"
            >
              Search
            </button>
          </div>
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
        {loading && rows.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500">
            <Loader2 size={16} className="animate-spin" />
            Loading customers…
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="mx-auto h-8 w-8 text-gray-300" />
            <p className="mt-3 text-sm font-medium text-gray-700">No customers found</p>
            <p className="mt-1 text-xs text-gray-500">
              Customers appear after a partner creates an order with recipient details.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Dropshipper</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold">Sales</th>
                  <th className="px-4 py-3 font-semibold">Last order</th>
                  <th className="px-4 py-3 font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50/80">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{c.fullName || "—"}</p>
                      <p className="text-xs text-gray-500">{c.phone || "—"}</p>
                      <p className="text-xs text-gray-400">{c.email || ""}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">
                        {partnerDisplayName(c.partner, "—")}
                      </p>
                      <p className="text-xs text-gray-400">{c.partner?.email || ""}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <span className="inline-flex items-start gap-1">
                        <MapPin size={12} className="mt-0.5 shrink-0 text-gray-400" />
                        <span>
                          {[c.addressLine1, c.city, c.state, c.postalCode]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800">{c.orderCount ?? 0}</td>
                    <td className="px-4 py-3 text-gray-800">{formatInr(c.totalSalesInr)}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {formatDateTime(c.lastOrderAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {c.partner?.id || c.dropshipperId ? (
                        <button
                          type="button"
                          onClick={() => setDetailId(c.partner?.id || c.dropshipperId)}
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-white"
                        >
                          Partner
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ListPager
          page={page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          onChange={setPage}
          disabled={loading}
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
