import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { AuthPageShell } from "../components/layout/AuthPageShell";
import {
  clearDropshipperSession,
  clearForceDropshipperLogin,
  getActivationLoginHint,
  setDropshipperSession,
  shouldForceDropshipperLogin
} from "../lib/api";
import { dropshipperAuthService } from "../services/dropshipperAuthService";
const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const fromActivation = Boolean(location?.state?.fromActivation) || shouldForceDropshipperLogin();
  const from = location?.state?.from?.pathname || "/dropshipper/products";
  const loginStartedRef = useRef(false);
  const sessionReleaseRef = useRef(null);
  const [identifier, setIdentifier] = useState(
    location.state?.email || location.state?.phone || getActivationLoginHint()
  );
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const releasePreviousSession = async () => {
    if (sessionReleaseRef.current) {
      await sessionReleaseRef.current;
      return;
    }
    sessionReleaseRef.current = (async () => {
      try {
        await dropshipperAuthService.releaseSessionForNewLogin();
      } catch {
        clearDropshipperSession();
      }
    })();
    try {
      await sessionReleaseRef.current;
    } finally {
      sessionReleaseRef.current = null;
    }
  };
  useEffect(() => {
    if (!fromActivation) return undefined;
    if (loginStartedRef.current) return undefined;
    void releasePreviousSession();
    return undefined;
  }, [fromActivation]);
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const id = identifier.trim();
    if (!id || !password) {
      setError("Enter email/phone and password.");
      return;
    }
    const body = { password };
    if (id.includes("@")) body.email = id;
    else body.phone = id.replace(/\D/g, "").slice(-10);
    setLoading(true);
    loginStartedRef.current = true;
    try {
      await releasePreviousSession();
      const data = await dropshipperAuthService.login(body);
      const accessToken = data.accessToken || data.data?.accessToken || data.token || null;
      if (!accessToken) {
        loginStartedRef.current = false;
        setError("Login succeeded but no access token returned.");
        return;
      }
      // Refresh token is set as httpOnly cookie by the API — not stored in localStorage.
      setDropshipperSession({
        accessToken,
        dropshipper: data.dropshipper || data.data?.dropshipper || data.user
      });
      clearForceDropshipperLogin();
      navigate(from, { replace: true });
    } catch (err) {
      loginStartedRef.current = false;
      setError(
        err?.message || "Login failed. Activate your account after admin approval first."
      );
    } finally {
      setLoading(false);
    }
  };
  return <AuthPageShell className="flex items-center">
      <div className="max-w-md mx-auto w-full space-y-6 bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-500/30 mb-3">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={2}
    d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
  />
            </svg>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-primary">
            Dropshipper Login
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Use email/phone + password after admin approval &amp; OTP activation
          </p>
        </div>

        {error ? <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600">
            {error}
          </div> : null}

        <form className="space-y-4" onSubmit={handleLoginSubmit}>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Email or phone
            </label>
            <Input
    type="text"
    required
    autoComplete="username"
    placeholder="you@example.com or 9876543210"
    value={identifier}
    onChange={(e) => setIdentifier(e.target.value)}
    className="w-full"
  />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Password
            </label>
            <Input
    type="password"
    required
    autoComplete="current-password"
    placeholder="••••••••"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    className="w-full"
  />
          </div>

          <Button
    type="submit"
    disabled={loading}
    className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-lg shadow-sm"
  >
            {loading ? "Signing in\u2026" : "Sign in"}
          </Button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center space-y-2 text-sm">
          <p className="text-slate-600">
            Admin approved you?{" "}
            <Link to="/dropshipper/activate" className="text-brand-600 font-medium hover:underline">
              Activate with OTP
            </Link>
          </p>
          <p className="text-slate-600">
            New partner?{" "}
            <Link to="/dropshipper/register" className="text-brand-600 font-medium hover:underline">
              Register &amp; pay
            </Link>
            {" \xB7 "}
            <Link to="/register?mode=status" className="text-slate-500 hover:text-slate-800 hover:underline">
              Check Application Status
            </Link>
          </p>
        </div>
      </div>
    </AuthPageShell>;
};
export {
  LoginPage
};
