import React from "react";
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
import { hasDropshipperPanelSession, isAuthBypassed } from "./lib/api";

/**
 * Panel routes require a real dropshipper JWT (activate -> login).
 * Bypass is local-dev only via VITE_DROPSHIPPER_AUTH_BYPASS.
 */
const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  if (!hasDropshipperPanelSession()) {
    return <Navigate to="/dropshipper/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
};

const PublicRoute = ({ children }) => {
  if (isAuthBypassed()) {
    return <>{children}</>;
  }
  if (hasDropshipperPanelSession()) {
    return <Navigate to="/dropshipper/products" replace />;
  }
  return <>{children}</>;
};

export const DropshipperApp = () => {
  return (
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
        <Route path="*" element={<Navigate to="/dropshipper/products" replace />} />
      </Route>
    </Routes>
  );
};

export default DropshipperApp;
