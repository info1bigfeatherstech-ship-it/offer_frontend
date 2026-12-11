import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useStore } from "../store/useStore";
import { StatusBadge } from "../components/common/StatusBadge";
import { StatCard } from "../components/common/StatCard";
import { EmptyState } from "../components/common/EmptyState";
import { formatCurrency, formatDate } from "../utils/formatters";
import { downloadOrderPDF, downloadOrderCSV } from "../utils/exportUtils";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import { ordersService } from "../services/ordersService";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "../components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "../components/ui/dropdown-menu";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell
} from "../components/ui/table";
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  Truck,
  Search,
  Eye,
  FileText,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  MoreHorizontal,
  Download,
  Copy,
  ChevronDown,
  RefreshCw,
  Loader2
} from "lucide-react";
const OrdersPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const newlyCreatedOrderId = location.state?.newlyCreatedOrderId;
  const {
    setSelectedOrderForDetail,
    addToast
  } = useStore();
  const [apiOrders, setApiOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [apiTotal, setApiTotal] = useState(0);
  const [apiTotalPages, setApiTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 7;
  const fetchOrders = useCallback(async (page, silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    try {
      const result = await ordersService.getOrders({ page, limit: pageSize });
      setApiOrders(result.orders);
      setApiTotal(result.total);
      setApiTotalPages(result.totalPages);
      useStore.getState().setOrders(result.orders);
      useStore.getState().setTotalOrdersCount(result.total);
    } catch (err) {
      console.error("Failed to load orders:", err);
      addToast({ type: "error", title: "Failed to Load Orders", message: "Could not fetch orders from server." });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [pageSize]);
  useEffect(() => {
    fetchOrders(currentPage);
  }, [currentPage]);
  const totalOrdersCount = apiTotal;
  const pendingCount = apiOrders.filter((o) => o.status === "pending").length;
  const approvedCount = apiOrders.filter((o) => o.status === "approved").length;
  const shippedOrDeliveredCount = apiOrders.filter(
    (o) => o.status === "shipped" || o.status === "delivered"
  ).length;
  const filteredOrders = useMemo(() => {
    let result = [...apiOrders];
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      result = result.filter(
        (o) => o.orderNumber.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || o.customer.email.toLowerCase().includes(q) || o.item.productName.toLowerCase().includes(q) || o.item.sku.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== "all") {
      result = result.filter((o) => o.status === statusFilter);
    }
    if (dateRange !== "all") {
      const now = (/* @__PURE__ */ new Date()).getTime();
      const oneDay = 24 * 60 * 60 * 1e3;
      if (dateRange === "today") {
        result = result.filter((o) => now - new Date(o.createdAt).getTime() <= oneDay);
      } else if (dateRange === "7days") {
        result = result.filter((o) => now - new Date(o.createdAt).getTime() <= 7 * oneDay);
      } else if (dateRange === "30days") {
        result = result.filter((o) => now - new Date(o.createdAt).getTime() <= 30 * oneDay);
      }
    }
    return result;
  }, [apiOrders, search, statusFilter, dateRange]);
  const isFiltered = search.trim() || statusFilter !== "all" || dateRange !== "all";
  const paginatedOrders = isFiltered ? filteredOrders : apiOrders;
  const totalPages = isFiltered ? Math.ceil(filteredOrders.length / pageSize) || 1 : apiTotalPages;
  const handleQuickDownloadPDF = (e, order) => {
    e.stopPropagation();
    try {
      downloadOrderPDF(order);
      addToast({
        type: "success",
        title: "PDF Export Ready",
        message: `Saved ${order.orderNumber}_Details.pdf`
      });
    } catch {
      addToast({
        type: "error",
        title: "Download Failed",
        message: "Could not export PDF."
      });
    }
  };
  const handleQuickDownloadCSV = (order) => {
    try {
      downloadOrderCSV(order);
      addToast({
        type: "success",
        title: "CSV Export Ready",
        message: `Saved ${order.orderNumber}_export.csv`
      });
    } catch {
      addToast({
        type: "error",
        title: "Download Failed",
        message: "Could not export CSV."
      });
    }
  };
  const handleCopyId = (orderNumber) => {
    navigator.clipboard.writeText(orderNumber);
    addToast({
      type: "info",
      title: "Order Number Copied",
      message: `${orderNumber} copied to clipboard.`
    });
  };
  const statusChips = [
    { key: "all", label: "All", short: "All" },
    { key: "pending", label: "Pending Approval", short: "Pending" },
    { key: "approved", label: "Approved", short: "Approved" },
    { key: "shipped", label: "Shipped", short: "Shipped" },
    { key: "delivered", label: "Delivered", short: "Delivered" },
    { key: "cancelled", label: "Cancelled", short: "Cancelled" },
    { key: "rejected", label: "Rejected", short: "Rejected" }
  ];
  return <div className="space-y-4 sm:space-y-5 min-w-0 overflow-x-hidden">
      {
    /* Header with action buttons */
  }
      <div className="flex flex-col gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-[1.35rem] font-semibold tracking-tight text-slate-900">
              All Orders
            </h2>
            <Badge variant="secondary" className="font-semibold text-brand-700 bg-brand-50 border-brand-200 shrink-0">
              {totalOrdersCount} Total
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1 hidden sm:block">
            Real-time fulfillment tracking, admin verification states, and on-demand dropship dispatch.
          </p>
        </div>

        {
    /* Action Buttons — wrap on mobile so page does not scroll sideways */
  }
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchOrders(currentPage, true)}
            disabled={isRefreshing}
            className="rounded-xl shadow-xs h-9 w-9 p-0 text-slate-700"
            title="Refresh orders"
          >
            {isRefreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/dropshipper/orders/serviceability")}
            className="rounded-xl shadow-xs gap-1.5 h-9 text-xs font-semibold text-slate-700 hover:text-brand-600 hover:border-brand-200"
          >
            <Truck className="w-3.5 h-3.5 text-brand-600 shrink-0" />
            <span className="hidden xs:inline sm:inline">Serviceability</span>
            <span className="sm:hidden">Check</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl shadow-xs gap-1.5 h-9 text-xs font-semibold text-slate-700"
              >
                <Download className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                <span className="hidden sm:inline">Export & Actions</span>
                <span className="sm:hidden">Export</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 shadow-soft-lg">
              <DropdownMenuLabel>Data Exports</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  if (filteredOrders.length > 0) {
                    handleQuickDownloadCSV(filteredOrders[0]);
                  }
                }}
              >
                <FileText className="w-4 h-4 text-brand-600 mr-2" />
                <span>Export CSV Data</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={(e) => {
                  if (filteredOrders.length > 0) {
                    handleQuickDownloadPDF(e, filteredOrders[0]);
                  }
                }}
              >
                <Download className="w-4 h-4 text-brand-600 mr-2" />
                <span>Download Sample PDF</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Batch Utilities</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => {
                  const ids = filteredOrders.map((o) => o.orderNumber).join(", ");
                  navigator.clipboard.writeText(ids);
                  addToast({
                    type: "info",
                    title: "Copied Batch IDs",
                    message: `${filteredOrders.length} order IDs copied to clipboard.`
                  });
                }}
              >
                <Copy className="w-4 h-4 text-slate-500 mr-2" />
                <span>Copy Visible IDs</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="sm"
            onClick={() => navigate("/dropshipper/orders/create")}
            className="rounded-xl shadow-soft h-9 gap-1.5 ml-auto sm:ml-0"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Create Order</span>
            <span className="sm:hidden">New</span>
          </Button>
        </div>
      </div>

      {
    /* Stat Cards — 2×2 on mobile so labels stay readable */
  }
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 min-w-0">
        <StatCard
          label="Total Orders"
          mobileLabel="Total"
          value={totalOrdersCount}
          subtext="All customer bookings"
          mobileSubtext="All bookings"
          icon={<ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />}
          accent="indigo"
          isActive={statusFilter === "all"}
          onClick={() => {
            setStatusFilter("all");
            setCurrentPage(1);
          }}
        />

        <StatCard
          label="Pending Approval"
          mobileLabel="Pending"
          value={pendingCount}
          subtext="Waiting for admin hold"
          mobileSubtext="Admin hold"
          icon={<Clock className="w-4 h-4 sm:w-5 sm:h-5" />}
          accent="amber"
          isActive={statusFilter === "pending"}
          onClick={() => {
            setStatusFilter("pending");
            setCurrentPage(1);
          }}
        />

        <StatCard
          label="Approved"
          mobileLabel="Approved"
          value={approvedCount}
          subtext="Dispatched to warehouse"
          mobileSubtext="Warehouse"
          icon={<CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />}
          accent="emerald"
          isActive={statusFilter === "approved"}
          onClick={() => {
            setStatusFilter("approved");
            setCurrentPage(1);
          }}
        />

        <StatCard
          label="Shipped / Delivered"
          mobileLabel="Shipped"
          value={shippedOrDeliveredCount}
          subtext="In transit or finished"
          mobileSubtext="In transit"
          icon={<Truck className="w-4 h-4 sm:w-5 sm:h-5" />}
          accent="blue"
          isActive={statusFilter === "shipped" || statusFilter === "delivered"}
          onClick={() => {
            setStatusFilter("shipped");
            setCurrentPage(1);
          }}
        />
      </div>

      {
    /* Filters — mobile: search + date + chips only (no duplicate status dropdown) */
  }
      <Card className="p-3 sm:p-4 shadow-soft space-y-2.5 sm:space-y-3">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search order #, customer, SKU…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9 pr-8 h-10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          ) : null}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
          {/* Desktop status select; mobile uses chips below */}
          <div className="hidden sm:block sm:w-44 shrink-0">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending Approval</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="shipped">Shipped</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-40 shrink-0">
            <Select
              value={dateRange}
              onValueChange={(val) => {
                setDateRange(val);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-full h-10">
                <SelectValue placeholder="Date" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Last 24 Hours</SelectItem>
                <SelectItem value="7days">Last 7 Days</SelectItem>
                <SelectItem value="30days">Last 30 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div
          className="flex gap-2 overflow-x-auto -mx-0.5 px-0.5 pb-0.5"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {statusChips.map((chip) => (
            <button
              type="button"
              key={chip.key}
              onClick={() => {
                setStatusFilter(chip.key);
                setCurrentPage(1);
              }}
              className={`text-xs px-3 py-1.5 rounded-full shrink-0 transition-colors whitespace-nowrap ${
                statusFilter === chip.key
                  ? "bg-brand-600 text-white font-semibold shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <span className="sm:hidden">{chip.short}</span>
              <span className="hidden sm:inline">{chip.label}</span>
            </button>
          ))}
        </div>
      </Card>

      {
    /* Newly Placed Order Success Banner */
  }
      {newlyCreatedOrderId && <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-900 shadow-xs animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-emerald-950">
                Payment Completed & Order Placed Successfully!
              </p>
              <p className="text-emerald-700 mt-0.5">
                Order <span className="font-mono font-bold text-emerald-900">{newlyCreatedOrderId}</span> is now recorded and fetched live from the orders API.
              </p>
            </div>
          </div>
          <Button
    size="sm"
    variant="outline"
    onClick={() => fetchOrders(1, true)}
    disabled={isLoading || isRefreshing}
    className="bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-100 self-start sm:self-auto text-xs font-semibold gap-1.5 shrink-0"
  >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Refresh API</span>
          </Button>
        </div>}

      {
    /* Orders list — mobile cards + desktop table */
  }
      <Card className="shadow-soft overflow-hidden min-w-0">
        {isLoading ? (
          <>
            <div className="md:hidden p-3 space-y-2.5 bg-slate-50/80">
              {Array.from({ length: Math.min(pageSize, 4) }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 animate-pulse space-y-3 border-l-[3px] border-l-slate-200"
                >
                  <div className="w-36 h-4 bg-slate-200 rounded" />
                  <div className="w-28 h-6 bg-slate-100 rounded-full" />
                  <div className="flex gap-3 rounded-xl bg-slate-50 px-2.5 py-2">
                    <div className="w-11 h-11 bg-slate-200 rounded-lg shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="w-3/4 h-3.5 bg-slate-200 rounded" />
                      <div className="w-1/2 h-3 bg-slate-100 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block divide-y divide-slate-100">
              {Array.from({ length: Math.min(pageSize, 4) }).map((_, i) => (
                <div key={i} className="p-4 animate-pulse space-y-3">
                  <div className="flex justify-between gap-3">
                    <div className="w-32 h-4 bg-slate-200 rounded" />
                    <div className="w-20 h-6 bg-slate-200 rounded-full" />
                  </div>
                  <div className="flex gap-3">
                    <div className="w-12 h-12 bg-slate-200 rounded-xl shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="w-3/4 h-3.5 bg-slate-200 rounded" />
                      <div className="w-1/2 h-3 bg-slate-100 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : paginatedOrders.length === 0 ? (
          <EmptyState
            title="No Orders Found"
            description="We couldn't find any orders matching your search or filters. You can create a new order anytime."
            actionLabel="Create New Order"
            onAction={() => navigate("/dropshipper/orders/create")}
          />
        ) : (
          <>
            {/* Mobile cards — status glued to order ID, clear card boundaries */}
            <div className="md:hidden p-3 space-y-2.5 bg-slate-50/80">
              {paginatedOrders.map((order) => {
                const isNewlyCreated = Boolean(
                  newlyCreatedOrderId &&
                    (order.orderNumber === newlyCreatedOrderId ||
                      order.id === newlyCreatedOrderId)
                );
                const items =
                  order.items && order.items.length > 0
                    ? order.items
                    : [order.item];
                const hasMultiple = items.length > 1;
                const totalQty = items.reduce(
                  (acc, it) => acc + (it?.quantity || 0),
                  0
                );
                const amount = formatCurrency(
                  order.totalAmount ??
                    (order.items && order.items.length > 0
                      ? order.items.reduce((acc, it) => acc + it.total, 0) +
                        (order.shippingCharges || 0)
                      : order.item.total + (order.shippingCharges || 0))
                );
                const statusRail =
                  {
                    pending: "border-l-amber-400",
                    approved: "border-l-emerald-500",
                    shipped: "border-l-blue-500",
                    delivered: "border-l-teal-500",
                    cancelled: "border-l-slate-400",
                    rejected: "border-l-rose-500",
                  }[order.status] || "border-l-amber-400";

                return (
                  <div
                    key={order.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedOrderForDetail(order)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedOrderForDetail(order);
                      }
                    }}
                    className={`rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-sm border-l-[3px] ${statusRail} transition-colors active:bg-slate-50 ${
                      isNewlyCreated ? "ring-2 ring-emerald-400/40" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-mono text-sm font-bold text-brand-700 truncate min-w-0">
                        {order.orderNumber}
                      </p>
                      {isNewlyCreated ? (
                        <Badge className="bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-wider py-0 px-1.5 shrink-0">
                          New
                        </Badge>
                      ) : null}
                    </div>

                    <div className="mb-3">
                      <StatusBadge status={order.status} size="sm" />
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        {formatDate(order.createdAt)}
                        {order.customer?.name
                          ? ` · ${order.customer.name}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 min-w-0 rounded-xl bg-slate-50/90 border border-slate-100 px-2.5 py-2">
                      <div className="relative shrink-0">
                        <img
                          src={order.item?.image}
                          alt=""
                          className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-white"
                        />
                        {hasMultiple ? (
                          <span className="absolute -top-1.5 -right-1.5 bg-brand-600 text-white font-bold text-[9px] px-1.5 py-0.5 rounded-full shadow-sm">
                            +{items.length - 1}
                          </span>
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                          {order.item?.productName || "Product"}
                          {hasMultiple ? (
                            <span className="ml-1 text-xs font-medium text-brand-600">
                              (+{items.length - 1})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                          {hasMultiple
                            ? `${totalQty} units · ${items.length} items`
                            : `Qty ${order.item?.quantity || 1} · ${order.item?.sku || "—"}`}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {amount}
                      </p>
                    </div>

                    <div
                      className="mt-3 flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedOrderForDetail(order)}
                        className="flex-1 h-9 rounded-xl text-xs font-semibold gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5 text-brand-600" />
                        View
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-9 w-9 p-0 rounded-xl shrink-0"
                            title="More actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuLabel>
                            Order {order.orderNumber}
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setSelectedOrderForDetail(order)}
                          >
                            <Eye className="w-4 h-4 text-brand-600" />
                            <span>View details</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => handleQuickDownloadPDF(e, order)}
                          >
                            <FileText className="w-4 h-4 text-brand-600" />
                            <span>Download PDF</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleQuickDownloadCSV(order)}
                          >
                            <Download className="w-4 h-4 text-brand-600" />
                            <span>Export CSV</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleCopyId(order.orderNumber)}
                          >
                            <Copy className="w-4 h-4 text-slate-500" />
                            <span>Copy Order ID</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="py-3.5 px-4 sm:px-6">Order ID</TableHead>
                    <TableHead className="py-3.5 px-4">Product Details</TableHead>
                    <TableHead className="py-3.5 px-4">Customer</TableHead>
                    <TableHead className="py-3.5 px-4">Date</TableHead>
                    <TableHead className="py-3.5 px-4">Amount</TableHead>
                    <TableHead className="py-3.5 px-4">Status</TableHead>
                    <TableHead className="py-3.5 px-4 sm:px-6 text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedOrders.map((order) => {
                    const isNewlyCreated = Boolean(
                      newlyCreatedOrderId &&
                        (order.orderNumber === newlyCreatedOrderId ||
                          order.id === newlyCreatedOrderId)
                    );
                    return (
                      <TableRow
                        key={order.id}
                        onClick={() => setSelectedOrderForDetail(order)}
                        className={`cursor-pointer group transition-colors ${
                          isNewlyCreated
                            ? "bg-emerald-50/80 hover:bg-emerald-100/70 border-l-4 border-l-emerald-500"
                            : ""
                        }`}
                      >
                        <TableCell className="font-mono font-bold text-brand-600 whitespace-nowrap px-4 sm:px-6">
                          <div className="flex items-center gap-2">
                            <span>{order.orderNumber}</span>
                            {isNewlyCreated ? (
                              <Badge className="bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-wider py-0 px-1.5">
                                Just Placed
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableCell className="px-4">
                          {(() => {
                            const items =
                              order.items && order.items.length > 0
                                ? order.items
                                : [order.item];
                            const hasMultiple = items.length > 1;
                            const totalQty = items.reduce(
                              (acc, it) => acc + it.quantity,
                              0
                            );
                            return (
                              <div className="flex items-center gap-3 min-w-[200px]">
                                <div className="relative shrink-0">
                                  <img
                                    src={order.item.image}
                                    alt=""
                                    className="w-10 h-10 rounded-xl object-cover border border-slate-200"
                                  />
                                  {hasMultiple ? (
                                    <span className="absolute -top-1.5 -right-1.5 bg-brand-600 text-white font-bold text-[9px] px-1.5 py-0.5 rounded-full shadow-sm">
                                      +{items.length - 1}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 truncate max-w-[220px]">
                                    {order.item.productName}
                                    {hasMultiple ? (
                                      <span className="ml-1.5 text-xs font-normal text-brand-600">
                                        (+{items.length - 1} more)
                                      </span>
                                    ) : null}
                                  </p>
                                  <span className="text-[11px] text-slate-500 font-mono">
                                    {hasMultiple
                                      ? `${totalQty} units across ${items.length} items`
                                      : `Qty: ${order.item.quantity} \u2022 ${order.item.sku}`}
                                  </span>
                                </div>
                              </div>
                            );
                          })()}
                        </TableCell>

                        <TableCell className="px-4">
                          <div>
                            <p className="font-medium text-slate-800">
                              {order.customer.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[150px]">
                              {order.customer.email ||
                                order.customer.phone ||
                                "\u2014"}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="px-4 text-slate-500 whitespace-nowrap">
                          {formatDate(order.createdAt)}
                        </TableCell>

                        <TableCell className="px-4 font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(
                            order.totalAmount ??
                              (order.items && order.items.length > 0
                                ? order.items.reduce(
                                    (acc, it) => acc + it.total,
                                    0
                                  ) + (order.shippingCharges || 0)
                                : order.item.total +
                                  (order.shippingCharges || 0))
                          )}
                        </TableCell>

                        <TableCell className="px-4 whitespace-nowrap">
                          <StatusBadge status={order.status} size="sm" />
                        </TableCell>

                        <TableCell
                          className="px-4 sm:px-6 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setSelectedOrderForDetail(order)}
                              className="h-8 w-8 text-slate-400 hover:text-brand-600"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-400 hover:text-slate-800"
                                  title="Order Options"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <DropdownMenuLabel>
                                  Order {order.orderNumber}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() =>
                                    setSelectedOrderForDetail(order)
                                  }
                                >
                                  <Eye className="w-4 h-4 text-brand-600" />
                                  <span>View Drawer</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={(e) =>
                                    handleQuickDownloadPDF(e, order)
                                  }
                                >
                                  <FileText className="w-4 h-4 text-brand-600" />
                                  <span>Download PDF</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleQuickDownloadCSV(order)}
                                >
                                  <Download className="w-4 h-4 text-brand-600" />
                                  <span>Export CSV</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleCopyId(order.orderNumber)
                                  }
                                >
                                  <Copy className="w-4 h-4 text-slate-500" />
                                  <span>Copy Order ID</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-3 px-3 sm:px-6 py-3 border-t border-slate-200/80 bg-slate-50/50 text-xs text-slate-500">
              <div className="min-w-0">
                <span className="hidden sm:inline">Showing </span>
                <span className="font-semibold text-slate-700">
                  {isFiltered
                    ? Math.min(
                        (currentPage - 1) * pageSize + 1,
                        filteredOrders.length
                      )
                    : Math.min((currentPage - 1) * pageSize + 1, apiTotal)}
                </span>
                –
                <span className="font-semibold text-slate-700">
                  {isFiltered
                    ? Math.min(currentPage * pageSize, filteredOrders.length)
                    : Math.min(currentPage * pageSize, apiTotal)}
                </span>
                <span className="text-slate-400"> / </span>
                <span className="font-semibold text-slate-700">
                  {isFiltered ? filteredOrders.length : apiTotal}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                  }}
                  disabled={currentPage === 1 || isLoading}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-xs font-semibold px-1 tabular-nums">
                  {currentPage}/{totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 p-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>;
};
var stdin_default = OrdersPage;
export {
  OrdersPage,
  stdin_default as default
};
