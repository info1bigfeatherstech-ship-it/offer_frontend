import { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "../../store/useStore";
import {
  Package,
  ShoppingBag,
  PlusCircle,
  ListOrdered,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Truck,
  Users,
  BarChart3,
  UserCircle,
} from "lucide-react";

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    sidebarCollapsed,
    toggleSidebar,
    orders,
    totalOrdersCount,
    fetchOrders,
  } = useStore();
  const isProductsActive = location.pathname.startsWith(
    "/dropshipper/products",
  );
  const isOrdersActive = location.pathname.startsWith("/dropshipper/orders");
  const isCreateOrderActive =
    location.pathname === "/dropshipper/orders/create";
  const isServiceabilityActive =
    location.pathname === "/dropshipper/orders/serviceability";
  const isAllOrdersActive = location.pathname === "/dropshipper/orders";
  const isCustomersActive = location.pathname.startsWith("/dropshipper/customers");
  const isAnalyticsActive = location.pathname.startsWith("/dropshipper/analytics");
  const isProfileActive = location.pathname.startsWith("/dropshipper/profile");
  const [ordersDropdownOpen, setOrdersDropdownOpen] = useState(true);
  useEffect(() => {
    fetchOrders();
  }, [fetchOrders, location.pathname]);
  useEffect(() => {
    if (isOrdersActive) {
      setOrdersDropdownOpen(true);
    }
  }, [location.pathname, isOrdersActive]);
  const orderCount = totalOrdersCount > 0 ? totalOrdersCount : orders.length;

  const navIdle =
    "text-slate-300 hover:text-white hover:bg-white/5";
  const navActive =
    "bg-white/10 text-white shadow-xs ring-1 ring-white/10";
  // OWB logo gold (#f7a221) instead of brand red
  const subActive =
    "bg-[#f7a221] text-[#0a1128] shadow-sm font-medium";

  return (
    <aside
      className={`hidden md:flex flex-col h-full min-h-0 shrink-0 bg-[#0B1220] border-r border-white/10 text-slate-200 transition-all duration-300 z-30 select-none ${sidebarCollapsed ? "w-20" : "w-64"}`}
    >
      {/* Brand Header — text-only (no icon); full name only in aside */}
      <div
        className={`shrink-0 flex items-center border-b border-white/10 ${sidebarCollapsed ? "h-16 px-2 justify-center" : "min-h-16 py-3 px-3 gap-2"}`}
      >
        <div
          className={`min-w-0 cursor-pointer ${sidebarCollapsed ? "" : "flex-1"}`}
          onClick={() => navigate("/dropshipper/products")}
          title="Offer Wale Baba Dropship"
        >
          {sidebarCollapsed ? (
            <span className="block text-center text-sm font-bold tracking-wide text-white leading-tight">
              OWB
            </span>
          ) : (
            <div className="min-w-0 pr-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[17px] font-bold tracking-tight text-white leading-snug whitespace-nowrap">
                  Offer Wale Baba
                </span>
                <span className="shrink-0 text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#f7a221] text-[#0a1128] leading-none">
                  Dropship
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 leading-none font-normal">
                Sourcing & Fulfillment
              </p>
            </div>
          )}
        </div>

        <button
          onClick={toggleSidebar}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 min-h-0 py-4 px-2.5 space-y-1.5 overflow-y-auto overscroll-contain">
        {!sidebarCollapsed && (
          <p className="px-3 text-[10px] font-medium text-slate-500 uppercase tracking-[0.12em] mb-2">
            Main Menu
          </p>
        )}

        {/* 1. Products */}
        <NavLink
          to="/dropshipper/products"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${isActive || isProductsActive ? navActive : navIdle} ${sidebarCollapsed ? "justify-center px-0" : ""}`
          }
          title={sidebarCollapsed ? "Products" : void 0}
        >
          <Package className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
          {!sidebarCollapsed && <span className="flex-1">Products</span>}
        </NavLink>

        {/* 2. Orders with Collapsible / Sliding Sub-tabs Dropdown */}
        <div className="space-y-1">
          <div
            onClick={() => {
              if (sidebarCollapsed) {
                toggleSidebar();
                setOrdersDropdownOpen(true);
              } else {
                setOrdersDropdownOpen(!ordersDropdownOpen);
              }
            }}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer group select-none ${isOrdersActive ? navActive : navIdle} ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            title={sidebarCollapsed ? "Orders" : void 0}
          >
            <ShoppingBag className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
            {!sidebarCollapsed && (
              <>
                <span className="flex-1 font-medium text-inherit">Orders</span>
                <span className="text-[10px] min-w-5 h-5 px-1.5 rounded-full bg-white/10 text-slate-200 font-medium flex items-center justify-center">
                  {orderCount}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${ordersDropdownOpen ? "rotate-180 text-white" : ""}`}
                />
              </>
            )}
          </div>

          {!sidebarCollapsed && (
            <AnimatePresence initial={false}>
              {ordersDropdownOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <div className="ml-3 pl-3 border-l border-white/15 space-y-1 pt-1 pb-1">
                    <NavLink
                      to="/dropshipper/orders"
                      end
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${isActive || isAllOrdersActive ? subActive : "text-slate-400 hover:text-white hover:bg-white/5"}`
                      }
                    >
                      <ListOrdered className="w-4 h-4 shrink-0" />
                      <span className="flex-1">All Orders</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium transition-all ${isAllOrdersActive ? "bg-[#0a1128]/15 text-[#0a1128]" : "bg-white/10 text-slate-400"}`}
                      >
                        {orderCount}
                      </span>
                    </NavLink>

                    <NavLink
                      to="/dropshipper/orders/create"
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${isActive || isCreateOrderActive ? subActive : "text-slate-400 hover:text-white hover:bg-white/5"}`
                      }
                    >
                      <PlusCircle className="w-4 h-4 shrink-0" />
                      <span className="flex-1">Create Order</span>
                      <span
                        className={`text-[9px] font-semibold px-1.5 py-0.5 rounded uppercase ${isCreateOrderActive ? "bg-[#0a1128]/15 text-[#0a1128]" : "bg-emerald-500/15 text-emerald-400"}`}
                      >
                        New
                      </span>
                    </NavLink>

                    <NavLink
                      to="/dropshipper/orders/serviceability"
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${isActive || isServiceabilityActive ? subActive : "text-slate-400 hover:text-white hover:bg-white/5"}`
                      }
                    >
                      <Truck className="w-4 h-4 shrink-0" />
                      <span className="flex-1">Serviceability</span>
                      <span
                        className={`text-[9px] font-semibold px-1.5 py-0.5 rounded uppercase ${isServiceabilityActive ? "bg-[#0a1128]/15 text-[#0a1128]" : "bg-white/10 text-slate-400"}`}
                      >
                        Check
                      </span>
                    </NavLink>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>

        <NavLink
          to="/dropshipper/customers"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${isActive || isCustomersActive ? navActive : navIdle} ${sidebarCollapsed ? "justify-center px-0" : ""}`
          }
          title={sidebarCollapsed ? "Customers" : void 0}
        >
          <Users className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
          {!sidebarCollapsed && <span className="flex-1">Customers</span>}
        </NavLink>

        <NavLink
          to="/dropshipper/analytics"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${isActive || isAnalyticsActive ? navActive : navIdle} ${sidebarCollapsed ? "justify-center px-0" : ""}`
          }
          title={sidebarCollapsed ? "Analytics" : void 0}
        >
          <BarChart3 className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
          {!sidebarCollapsed && <span className="flex-1">Analytics</span>}
        </NavLink>

        <NavLink
          to="/dropshipper/profile"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${isActive || isProfileActive ? navActive : navIdle} ${sidebarCollapsed ? "justify-center px-0" : ""}`
          }
          title={sidebarCollapsed ? "Profile" : void 0}
        >
          <UserCircle className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
          {!sidebarCollapsed && <span className="flex-1">Profile</span>}
        </NavLink>
      </div>

      {/* Footer Info Box */}
      {!sidebarCollapsed && (
        <div className="p-3.5 m-3 shrink-0 rounded-2xl bg-white/5 border border-white/10">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-medium text-slate-100">
              Supplier Network Active
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            All dropship items reflect verified real-time factory pricing.
          </p>
        </div>
      )}
    </aside>
  );
};
export { Sidebar };
