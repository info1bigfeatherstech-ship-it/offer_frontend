import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Layout } from "./components/layout/Layout";
import { ProductsPage } from "./pages/ProductsPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { OrdersPage } from "./pages/OrdersPage";
import { CreateOrderPage } from "./pages/CreateOrderPage";
import { ServiceabilityPage } from "./pages/ServiceabilityPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ActivatePage } from "./pages/ActivatePage";
import { RenewPage } from "./pages/RenewPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CustomersPage } from "./pages/CustomersPage";
import {
  ensureDropshipperSession,
  getAuthToken,
  hasDropshipperPanelSession,
  isAuthBypassed,
  shouldForceDropshipperLogin
} from "./lib/api";

/**
 * Panel routes require a real dropshipper JWT (activate -> login).
 * Bypass is local-dev only via VITE_DROPSHIPPER_AUTH_BYPASS.
 * If the access JWT expired, silent-refresh via httpOnly cookie before kicking to login.
 */
const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  const forceLogin = shouldForceDropshipperLogin();
  const [status, setStatus] = useState(() => {
    if (forceLogin) return "denied";
    if (isAuthBypassed()) return "ok";
    if (getAuthToken()) return "ok";
    if (hasDropshipperPanelSession()) return "checking";
    return "denied";
  });

  useEffect(() => {
    let cancelled = false;
    if (forceLogin) {
      setStatus("denied");
      return undefined;
    }
    if (isAuthBypassed()) {
      setStatus("ok");
      return undefined;
    }
    if (getAuthToken()) {
      setStatus("ok");
      return undefined;
    }
    (async () => {
      const ok = await ensureDropshipperSession();
      if (!cancelled) setStatus(ok ? "ok" : "denied");
    })();
    return () => {
      cancelled = true;
    };
  }, [forceLogin, location.pathname]);

  if (forceLogin || status === "denied") {
    return (
      <Navigate
        to="/dropshipper/login"
        state={forceLogin ? { fromActivation: true } : { from: location }}
        replace
      />
    );
  }
  if (status === "checking") {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-slate-500 text-sm">
        Checking session…
      </div>
    );
  }
  return <>{children}</>;
};

const PublicRoute = ({ children }) => {
  const location = useLocation();
  const forceLogin = Boolean(location?.state?.fromActivation) || shouldForceDropshipperLogin();
  const [status, setStatus] = useState(() => {
    if (isAuthBypassed() || forceLogin) return "guest";
    if (hasDropshipperPanelSession()) return "checking";
    return "guest";
  });

  useEffect(() => {
    let cancelled = false;
    if (isAuthBypassed() || forceLogin) {
      setStatus("guest");
      return undefined;
    }
    if (!hasDropshipperPanelSession()) {
      setStatus("guest");
      return undefined;
    }
    (async () => {
      const ok = await ensureDropshipperSession();
      if (!cancelled) setStatus(ok ? "authed" : "guest");
    })();
    return () => {
      cancelled = true;
    };
  }, [forceLogin]);

  if (isAuthBypassed()) {
    return <>{children}</>;
  }
  if (status === "checking") {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-slate-500 text-sm">
        Checking session…
      </div>
    );
  }
  if (status === "authed") {
    return <Navigate to="/dropshipper/products" replace />;
  }
  return <>{children}</>;
};

export const DropshipperApp = () => {
  return (
    <div className="dropshipper-shell min-h-screen">
    <Routes>
      <Route
        path="login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />
      <Route path="register" element={<RegisterPage />} />
      <Route path="activate" element={<ActivatePage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dropshipper/products" replace />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/:id" element={<ProductDetailPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/create" element={<CreateOrderPage />} />
        <Route path="orders/serviceability" element={<ServiceabilityPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="renew" element={<RenewPage />} />
        <Route path="*" element={<Navigate to="/dropshipper/products" replace />} />
      </Route>
    </Routes>
    </div>
  );
};

export default DropshipperApp;
