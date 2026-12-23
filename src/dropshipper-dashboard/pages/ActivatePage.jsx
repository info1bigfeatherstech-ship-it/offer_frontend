import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { AuthPageShell } from "../components/layout/AuthPageShell";
import { dropshipperAuthService } from "../services/dropshipperAuthService";
import { clearDropshipperSession, markForceDropshipperLogin } from "../lib/api";
function parseIdentifier(raw) {
  const value = String(raw || "").trim();
  if (!value) return {};
  if (value.includes("@")) return { email: value.toLowerCase() };
  const digits = value.replace(/\D/g, "").slice(-10);
  if (digits.length === 10) return { phone: digits };
  return {};
}
const ActivatePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preset = searchParams.get("email") || searchParams.get("phone") || "";
  const [identifier, setIdentifier] = useState(preset);
  const [step, setStep] = useState("id");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [activated, setActivated] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const formLocked = loading || activated;
  const loginNavTimerRef = useRef(null);
  useEffect(() => {
    return () => {
      if (loginNavTimerRef.current != null) {
        window.clearTimeout(loginNavTimerRef.current);
      }
    };
  }, []);
  const sendOtp = async (opts) => {
    setError("");
    setSuccess("");
    const parsed = parseIdentifier(identifier);
    if (!parsed.email && !parsed.phone) {
      setError("Enter your registered email or 10-digit phone number.");
      return false;
    }
    setLoading(true);
    try {
      const data = await dropshipperAuthService.sendActivationOtp(parsed);
      setSuccess(data?.message || "OTP sent to your registered email.");
      setStep("otp");
      return true;
    } catch (err) {
      const msg = err?.message || "Could not send OTP. Admin must approve your paid request first.";
      const alreadyCooling = err?.status === 429 || err?.code === "OTP_RESEND_COOLDOWN" || /wait|cooldown|already/i.test(String(msg));
      if (!opts?.advanceOnlyOnSuccess && alreadyCooling) {
        setSuccess("Please wait before requesting another OTP. If you already received one, enter it below.");
        setStep("otp");
        setError("");
        return true;
      }
      setError(msg);
      return false;
    } finally {
      setLoading(false);
    }
  };
  const handleContinue = async (e) => {
    e.preventDefault();
    await sendOtp();
  };
  const handleComplete = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    const parsed = parseIdentifier(identifier);
    if (!parsed.email && !parsed.phone) {
      setError("Enter your registered email or phone.");
      return;
    }
    if (!otp.trim()) {
      setError("Enter the OTP from your email.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }
    setLoading(true);
    let activated = false;
    try {
      const data = await dropshipperAuthService.completeActivation({
        ...parsed,
        otp: otp.trim(),
        password,
        confirmPassword
      });
      markForceDropshipperLogin(parsed.email || parsed.phone || "");
      try {
        await dropshipperAuthService.releaseSessionForNewLogin();
      } catch {
        clearDropshipperSession();
      }
      activated = true;
      setActivated(true);
      setSuccess(
        data?.message || "Account activated. Your subscription has started. Please login."
      );
      loginNavTimerRef.current = window.setTimeout(() => {
        navigate("/dropshipper/login", {
          replace: true,
          state: {
            email: parsed.email || "",
            phone: parsed.phone || "",
            fromActivation: true
          }
        });
      }, 1e3);
    } catch (err) {
      setError(err?.message || "Activation failed");
    } finally {
      if (!activated) setLoading(false);
    }
  };
  const passwordsMismatch = Boolean(password && confirmPassword && password !== confirmPassword);
  return <AuthPageShell className="flex items-center">
      <div className="max-w-md mx-auto w-full space-y-6 bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">
            Activate account
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            After admin approval: enter email or phone, request OTP, then create your login password.
          </p>
        </div>

        {error ? <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600">
            {error}
          </div> : null}
        {success ? <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-700">
            {success}
          </div> : null}
        {step === "id" ? <form className="space-y-4" onSubmit={handleContinue}>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email or phone
              </label>
              <Input
    type="text"
    value={identifier}
    onChange={(e) => setIdentifier(e.target.value)}
    placeholder="you@example.com or 9876543210"
    disabled={formLocked}
    autoComplete="username"
    required
  />
              <p className="mt-1 text-xs text-slate-400">
                Use the same email or mobile from registration.
              </p>
            </div>
            <Button
    type="submit"
    disabled={formLocked}
    className="w-full bg-brand-600 hover:bg-brand-700 text-white"
  >
              {loading ? "Sending\u2026" : "Send OTP"}
            </Button>
            <button
    type="button"
    disabled={formLocked}
    onClick={() => {
      const parsed = parseIdentifier(identifier);
      if (!parsed.email && !parsed.phone) {
        setError("Enter your registered email or 10-digit phone number.");
        return;
      }
      setError("");
      setSuccess("Enter the OTP you already received, then create a password.");
      setStep("otp");
    }}
    className="w-full text-sm text-brand-600 hover:underline"
  >
              I already have an OTP
            </button>
          </form> : <form className="space-y-4" onSubmit={handleComplete}>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email or phone
              </label>
              <Input
    type="text"
    value={identifier}
    onChange={(e) => setIdentifier(e.target.value)}
    disabled={formLocked}
  />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                OTP
              </label>
              <Input
    value={otp}
    onChange={(e) => setOtp(e.target.value)}
    placeholder="Enter OTP from email"
    disabled={formLocked}
    required
    autoFocus
  />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Create password
              </label>
              <Input
    type="password"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    placeholder="Min 8 characters"
    disabled={formLocked}
    required
  />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Confirm password
              </label>
              <Input
    type="password"
    value={confirmPassword}
    onChange={(e) => setConfirmPassword(e.target.value)}
    placeholder="Re-enter password"
    disabled={formLocked}
    required
  />
              {passwordsMismatch ? <p className="mt-1 text-xs text-red-600">
                  Password and confirm password do not match.
                </p> : null}
            </div>
            <Button
    type="submit"
    disabled={formLocked}
    className="w-full bg-brand-600 hover:bg-brand-700 text-white"
  >
              {activated ? "Activated. Redirecting to login\u2026" : loading ? "Activating\u2026" : "Verify OTP & create login"}
            </Button>
            <div className="flex flex-col gap-2 text-center text-sm">
              <button
    type="button"
    disabled={formLocked}
    onClick={() => sendOtp({ advanceOnlyOnSuccess: true })}
    className="text-brand-600 hover:underline"
  >
                Resend OTP
              </button>
              <button
    type="button"
    disabled={formLocked}
    onClick={() => {
      setStep("id");
      setError("");
      setSuccess("");
    }}
    className="text-slate-500 hover:underline"
  >
                Change email / phone
              </button>
            </div>
          </form>}

        <div className="text-center text-sm text-slate-500 space-y-1">
          <p>Paid registration → admin approve → request OTP here → then login.</p>
          <p>
            <Link to="/dropshipper/login" className="text-brand-600 hover:underline">
              Already activated? Login
            </Link>
            {" \xB7 "}
            <Link to="/dropshipper/register" className="text-brand-600 hover:underline">
              Register
            </Link>
          </p>
        </div>
      </div>
    </AuthPageShell>;
};
var stdin_default = ActivatePage;
export {
  ActivatePage,
  stdin_default as default
};
