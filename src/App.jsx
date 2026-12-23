import React, { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import ToastConfig from "./components/Common/ToastConfig";
import "react-toastify/dist/ReactToastify.css";

import Navbar from "./components/Common/Navbar";
import Footer from "./components/Common/Footer";
import LogRegister from "./components/USER_LOGIN_SEGMENT/LogRegister";


import Homepage from "./components/Webside_Pages/Homepage";
import CustomerCare from "./components/Webside_Pages/CustomerCare";
import CatProducts from "./User_Side_Web_Interface/Product_segment/CatPro_segment/CatProducts";
import ProductDetail from "./User_Side_Web_Interface/Product_segment/Productdetail";
import ShopByPrice from "./User_Side_Web_Interface/ShopByPriceSegment/ShopByPrice";

const UserDashboard = lazy(() => import("./User_Side_Web_Interface/User_Dash_Segment/UserDashboard"));
const AdminDashboard = lazy(() => import("./components/ADMIN_SEGMENT/Admin_dashboard"));
const UserTab = lazy(() => import("./components/ADMIN_SEGMENT/ADMIN_TABS/USER/UserTab"));
const InfluencerFormPage = lazy(() => import("./components/ADMIN_SEGMENT/Influencer/Influencer"));
const DropshipperApp = lazy(() => import("./dropshipper-dashboard/DropshipperApp"));

// ── New admin auth imports ────────────────────────────────────────────────────
import AdminLogin        from "./components/ADMIN_SEGMENT/ADMIN_LOGIN_SEGMENT/AdminLogin";
import AdminUnauthorized from "./components/ADMIN_SEGMENT/ADMIN_LOGIN_SEGMENT/AdminUnauthorized";
import AdminPrivateRoute from "./components/ADMIN_SEGMENT/ADMIN_LOGIN_SEGMENT/AdminPrivateRoute";
import { adminForceLogout } from "./components/ADMIN_SEGMENT/ADMIN_REDUX_MANAGEMENT/adminAuthSlice";

// ─────────────────────────────────────────────────────────────────────────────

import { logoutUser, fetchMe, forceLogout } from "./components/REDUX_FEATURES/REDUX_SLICES/authSlice";
import { USER_ACCESS_TOKEN_KEY } from "./SERVICES/axiosInstance";
import { isCustomerTokenCompatible } from "./SERVICES/authPortalSession";

// ── These two are fine at app-level — they power Navbar badges ───────────────
import useWishlistInit from "./components/HOOKS/useWishlistInit";
import useCartInit from "./components/HOOKS/useCartInit";
import usePushNotifications from "./components/HOOKS/usePushNotifications";
import PushNotificationPrompt from "./components/Common/PushNotificationPrompt";
import InstallAppPrompt from "./components/Common/InstallAppPrompt";
import { isPwaInstalled } from "./utils/pwaInstallPrompt";
import { subscribeToWebPush, syncPwaInstallAttribution } from "./utils/pushNotifications";
import Checkout from "./User_Side_Web_Interface/CHECKOUT/Checkout";
import ContactUs from "./components/Common/Contact";
import TagProducts from "./User_Side_Web_Interface/User_Dash_Segment/UserSubPages/TagProducts";
import BulkOrderPage from "./components/Webside_Pages/BulkOrderPage";
// Hidden until dropshipper public flow is fully tested
// import BecomeDropshipper from "./components/Webside_Pages/BecomeDropshipper";
import CustomizeGiftPage from "./components/Webside_Pages/CustomizeGiftPage";
import AboutUs from "./components/Common/AboutUs";
import Policy from "./components/Common/Policy";
import ScrollRestoration from "./components/ScrollRestoration";
import GoogleAnalyticsTracker from "./components/GoogleAnalyticsTracker";

// ─────────────────────────────────────────────────────────────────────────────

// ── Optional: protect /account routes ────────────────────────────────────────
const PrivateRoute = ({ children }) => {
    const { isLoggedIn } = useSelector((state) => state.auth);
    // Redirect to home if not logged in, preserving intended destination
    return isLoggedIn ? children : <Navigate to="/" replace />;
};

const AppContent = () => {
    const dispatch = useDispatch();
    const { isLoggedIn, user } = useSelector((state) => state.auth);
    const location = useLocation();

    const [searchQuery, setSearchQuery]   = useState("");
    const [isMenuOpen,  setIsMenuOpen]    = useState(false);
    const [isAuthOpen,  setIsAuthOpen]    = useState(false);
    const [pushPromptVisible, setPushPromptVisible] = useState(false);
    // If PWA already installed, never block notifications behind install UI.
    const [installPromptOpen, setInstallPromptOpen] = useState(() => !isPwaInstalled());

    // ── isAdminRoute now also covers /admin/login and /admin/unauthorized ─────
    const isAdminRoute = location.pathname.startsWith('/babapanel') ||
                         location.pathname.startsWith('/babadash') ||
                         location.pathname.startsWith('/admin/login') ||
                         location.pathname.startsWith('/admin/unauthorized')||
                         location.pathname.startsWith('/no-access') ||
                         location.pathname.startsWith('/dropshipper');

    // ── Cart & wishlist — fine here, they drive Navbar badges ────────────────
    // DO NOT call these again inside any tab component
    // useWishlistInit();
    // useCartInit();
    // In App.jsx — also skip wishlist/cart on admin routes
        useWishlistInit(!isAdminRoute);  // pass enabled flag
        useCartInit(!isAdminRoute);
    const { canPrompt: canShowPushPrompt } = usePushNotifications(
        isLoggedIn && !isAdminRoute,
        isLoggedIn
    );

    // Install first → wait 1 min after install UI closes (or already installed) → then notifications.
    // Never stack with install or auth modal.
    useEffect(() => {
        if (isAdminRoute || !canShowPushPrompt || installPromptOpen || isAuthOpen) {
            setPushPromptVisible(false);
            return undefined;
        }
        const delayMs = 60 * 1000;
        const t = window.setTimeout(() => setPushPromptVisible(true), delayMs);
        return () => window.clearTimeout(t);
    }, [isAdminRoute, canShowPushPrompt, installPromptOpen, isAuthOpen]);

    // If user logged in after tapping Allow while guest, finish subscribe.
    useEffect(() => {
        if (!isLoggedIn || isAdminRoute) return undefined;
        let pending = false;
        try {
            pending = sessionStorage.getItem('owb_push_subscribe_after_login') === '1';
        } catch {
            // ignore
        }
        if (!pending) return undefined;
        let cancelled = false;
        (async () => {
            try {
                sessionStorage.removeItem('owb_push_subscribe_after_login');
                if (cancelled) return;
                await subscribeToWebPush();
                setPushPromptVisible(false);
            } catch {
                // ignore — user can retry from prompt next visit
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [isLoggedIn, isAdminRoute]);

    // Attribute PWA install for logged-in users (standalone or just-installed this session).
    useEffect(() => {
        if (!isLoggedIn || isAdminRoute) return undefined;
        let cancelled = false;
        (async () => {
            try {
                if (cancelled) return;
                await syncPwaInstallAttribution({ isLoggedIn: true });
            } catch {
                // never block app
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [isLoggedIn, isAdminRoute]);

    // ── On app load: restore user session silently if token exists ────────────
    // This populates auth.user — UserDashboard sidebar reads from here directly
    // No separate profile fetch needed in UserDashboard
   // App.jsx — AppContent component
            useEffect(() => {
                try {
                    const token = localStorage.getItem(USER_ACCESS_TOKEN_KEY);
                    if (!token || isAdminRoute) return;
                    if (!isCustomerTokenCompatible(token, "ecomm")) {
                        dispatch(forceLogout());
                        return;
                    }
                    dispatch(fetchMe());
                } catch {
                    /* never block render */
                }
            }, [dispatch, isAdminRoute]);

    // ── Listen for forced logout (token refresh failure) — user auth ──────────
    // adminForceLogout is also dispatched here so both slices stay in sync
    // when the shared axios interceptor fires the auth:logout event
    // useEffect(() => {
    //     const handleForceLogout = () => {
    //         dispatch(forceLogout());
    //         dispatch(adminForceLogout());
    //     };
    //     window.addEventListener("auth:logout", handleForceLogout);
    //     return () => window.removeEventListener("auth:logout", handleForceLogout);
    // }, [dispatch]);

    useEffect(() => {
        const handleUserForceLogout = () => {
            dispatch(forceLogout());
        };

        const handleAdminForceLogout = () => {
            dispatch(adminForceLogout());
        };

        window.addEventListener("auth:logout:user", handleUserForceLogout);
        window.addEventListener("auth:logout:admin", handleAdminForceLogout);

        return () => {
            window.removeEventListener("auth:logout:user", handleUserForceLogout);
            window.removeEventListener("auth:logout:admin", handleAdminForceLogout);
        };
    }, [dispatch]);

    // ── Show auth popup once per session (not on admin routes) ───────────────  // remove comment to show auth popup
    // useEffect(() => {
    //     const hasVisited = sessionStorage.getItem("hasVisitedBABA");
    //     if (!hasVisited && !isLoggedIn && !isAdminRoute) {
    //         const timer = setTimeout(() => {
    //             setIsAuthOpen(true);
    //             sessionStorage.setItem("hasVisitedBABA", "true");
    //         }, 2000);
    //         return () => clearTimeout(timer);
    //     }
    // }, [isLoggedIn, isAdminRoute]);

    const handleLoginSuccess = () => setIsAuthOpen(false);
    const handleLogout       = () => dispatch(logoutUser());
    const openAuthModal      = () => setIsAuthOpen(true);

    return (
        <div className="min-h-screen">
            <ScrollRestoration />

            {!isAdminRoute && (
                <Navbar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    isMenuOpen={isMenuOpen}
                    setIsMenuOpen={setIsMenuOpen}
                    isLoggedIn={isLoggedIn}
                    user={user}
                    onOpenAuth={openAuthModal}
                    onLogout={handleLogout}
                />
            )}

            {/*
              ScrollRestoration may set minHeight on #owb-scroll-shell during POP
              so <Footer /> (sibling below) cannot sit in the viewport at a deep Y
              while Home/product content is still short. Cleared when restore finishes.
            */}
            <div id="owb-scroll-shell">
            <Suspense fallback={
                <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-gray-500">
                    <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-sm font-medium">Loading panel...</p>
                </div>
            }>
                <Routes>
                {/* ── Public routes ──────────────────────────────────────── */}
                <Route path="/"                element={<Homepage onOpenAuth={openAuthModal} />} />
                <Route path="/customer-care"   element={<CustomerCare onOpenAuth={openAuthModal} />} />
                <Route path="/category/:slug"  element={<CatProducts />} />
                <Route path="/contact"  element={<ContactUs />} />
                <Route path="/products/:slug"  element={<ProductDetail openAuthModal={openAuthModal} isLoggedIn={isLoggedIn} />} />
                  <Route path="/shopbyprice/:slug" element={<ShopByPrice />} />

                {/* ── Admin auth routes (public — no AdminPrivateRoute) ───── */}
                <Route path="/admin/login"        element={<AdminLogin />} />
                <Route path="/admin/unauthorized" element={<AdminUnauthorized />} />


                      {/*
                 * ── /no-access — shown to regular users who hit admin URLs ──
                 * Public route — no auth needed to VIEW this page.
                 * The UserTab component handles its own "Take Me Home" button.
                 */}
                <Route path="/no-access" element={<UserTab />} />
                {/* ── Admin protected routes ─────────────────────────────── */}
                {/*
                 *  /admin          → AdminPrivateRoute checks adminAuth slice
                 *  /admindash/*    → same guard, AdminDashboard handles tabs internally
                 *
                 *  AdminPrivateRoute behaviour:
                 *    - status idle/loading  → spinner (never premature redirect)
                 *    - not logged in        → /admin/login
                 *    - wrong role           → /admin/unauthorized
                 *    - valid admin role     → renders AdminDashboard
                 */}
                <Route
                    path="/babapanel"
                    element={
                         <AdminPrivateRoute>
                             <AdminDashboard />
                         </AdminPrivateRoute>
                      
                    }
                />
                <Route
                    path="/babadash/*"
                    element={
                          <AdminPrivateRoute>
                            <AdminDashboard />
                          </AdminPrivateRoute>
                     
                    }
                />

                {/* ── Customer segment ───────────────────────────── */}
                {/* <Route path="/admindash/customers/*" element={<CustomerDashboard />} /> */}

                {/* ── User account routes ────────────────────────────────── */}
                {/*
                 *  /account            → redirects to /account/userprofile
                 *  /account/:activeTab → UserDashboard handles the switch internally
                 *
                 *  Wrapped in PrivateRoute — remove it if you want public access
                 *  and handle the "not logged in" state inside UserDashboard itself.
                 */}
                <Route
                    path="/account"
                    element={<Navigate to="/account/userprofile" replace />}
                />
                <Route path="/about" element={<AboutUs/>}/>
                <Route path="/policies/:slug" element={<Policy/>}/>
                <Route
                    path="/account/:activeTab"
                    element={
                        <PrivateRoute>
                            <UserDashboard />
                        </PrivateRoute>
                    }
                />
                <Route path="/on-sale"       element={<TagProducts tag="on-sale" />} />
                <Route path="/today-arrival" element={<TagProducts tag="today-arrival" />} />
                <Route path="/bulk"          element={<BulkOrderPage />} />
                <Route path="/bulk-order"    element={<BulkOrderPage />} />
                {/* Hidden until dropshipper public flow is fully tested */}
                {/* <Route path="/become-dropshipper" element={<BecomeDropshipper />} /> */}
                <Route path="/dropshipper/*" element={<DropshipperApp />} />
                <Route path="/customize-gift" element={<CustomizeGiftPage />} />
                <Route path="/Influencer" element={<InfluencerFormPage/>} />

                    <Route path="/checkout" element={<Checkout />} />

                {/* ── 404 fallback ───────────────────────────────────────── */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
            </div>

            {!isAdminRoute && <Footer />}

            {!isAdminRoute && (
                <LogRegister
                    isOpen={isAuthOpen}
                    onClose={() => setIsAuthOpen(false)}
                    onLoginSuccess={handleLoginSuccess}
                />
            )}

            {!isAdminRoute && (
                <PushNotificationPrompt
                    visible={pushPromptVisible}
                    isLoggedIn={isLoggedIn}
                    onNeedLogin={() => setIsAuthOpen(true)}
                    onDismiss={() => setPushPromptVisible(false)}
                />
            )}

            {!isAdminRoute && <InstallAppPrompt enabled={!isAdminRoute} onVisibilityChange={setInstallPromptOpen} />}
           
        </div>
    );
};

const App = () => {
    return (
        <Router>
               <ToastConfig />  {/* Clean! */}
            <GoogleAnalyticsTracker />
            <AppContent />
        </Router>
    );
};

export default App;

