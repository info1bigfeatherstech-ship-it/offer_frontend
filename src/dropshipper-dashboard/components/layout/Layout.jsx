import { useCallback, useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { MobileBottomBar } from "./MobileBottomBar";
import { ToastContainer } from "../common/ToastContainer";
import { SubscriptionWarningBanner } from "../common/SubscriptionWarningBanner";
import { ProductDetailModal } from "../products/ProductDetailModal";
import { OrderDetailDrawer } from "../orders/OrderDetailDrawer";
import { useStore } from "../../store/useStore";
const Layout = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const selectedProductForModal = useStore(
    (state) => state.selectedProductForModal,
  );
  const setSelectedProductForModal = useStore(
    (state) => state.setSelectedProductForModal,
  );
  const selectedOrderForDetail = useStore(
    (state) => state.selectedOrderForDetail,
  );
  const setSelectedOrderForDetail = useStore(
    (state) => state.setSelectedOrderForDetail,
  );
  const setSelectedProductForCreate = useStore(
    (state) => state.setSelectedProductForCreate,
  );
  const setActiveOrderTab = useStore((state) => state.setActiveOrderTab);
  useEffect(() => {
    useStore.getState().fetchOrders?.();
  }, []);
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  const handleCreateOrderFromProduct = useCallback(
    (product) => {
      setSelectedProductForCreate(product);
      setActiveOrderTab("create");
      navigate("/dropshipper/orders/create");
    },
    [setSelectedProductForCreate, setActiveOrderTab, navigate],
  );
  const handleCloseProductModal = useCallback(() => {
    setSelectedProductForModal(null);
  }, [setSelectedProductForModal]);
  const handleCloseOrderDetail = useCallback(() => {
    setSelectedOrderForDetail(null);
  }, [setSelectedOrderForDetail]);
  return (
    <div className="flex h-screen w-full bg-[#F5F7FA] text-slate-900 overflow-hidden font-sans">
      {/* Collapsible Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Sticky Top Bar */}
        <TopBar />

        {/* Scrollable Content Container */}
        <main ref={mainRef} className="flex-1 overflow-y-auto overflow-x-hidden pb-16 md:pb-6 overscroll-contain">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 min-w-0">
            <SubscriptionWarningBanner />
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomBar />

      {/* Toast Notifications */}
      <ToastContainer />

      {/* Global Product Detail Drawer / Slide-Over */}
      <ProductDetailModal
        product={selectedProductForModal}
        isOpen={Boolean(selectedProductForModal)}
        onClose={handleCloseProductModal}
        onCreateOrder={handleCreateOrderFromProduct}
      />

      {/* Global Order Detail Drawer */}
      <OrderDetailDrawer
        order={selectedOrderForDetail}
        isOpen={Boolean(selectedOrderForDetail)}
        onClose={handleCloseOrderDetail}
      />
    </div>
  );
};
export { Layout };
