import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { dropshipperAuthService } from "../../services/dropshipperAuthService";

/**
 * Soft banner for subscription expiry / min-orders warnings from GET /auth/me.
 * Hidden when policy features are off (API returns empty warnings).
 */
export function SubscriptionWarningBanner() {
  const navigate = useNavigate();
  const [warnings, setWarnings] = useState([]);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    dropshipperAuthService
      .me()
      .then((data) => {
        if (cancelled) return;
        const list = data?.dropshipper?.subscriptionWarnings;
        setWarnings(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (!cancelled) setWarnings([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (dismissed || !warnings.length) return null;

  const hasExpiry = warnings.some((w) => w.type === "subscription_expiring");
  const isHigh =
    warnings.some((w) => w.severity === "high") || hasExpiry;
  // Always warning tone (amber); stronger border when expiry / high severity
  const tone = isHigh
    ? "border-amber-400 bg-amber-50 text-amber-950"
    : "border-amber-300 bg-amber-50 text-amber-950";

  return (
    <div
      className={`mb-4 rounded-xl border px-3 py-3 sm:px-4 shadow-sm ${tone}`}
      role="status"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
          aria-hidden
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-sm font-semibold text-amber-950">Account warning</p>
          <ul className="space-y-1 text-sm text-amber-900/90">
            {warnings.map((w) => (
              <li key={`${w.type}-${w.monthKey || w.expiresAt || w.message}`}>{w.message}</li>
            ))}
          </ul>
          {hasExpiry ? (
            <button
              type="button"
              onClick={() => navigate("/dropshipper/renew")}
              className="mt-1 inline-flex rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
            >
              Renew subscription
            </button>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Dismiss warning"
          onClick={() => setDismissed(true)}
          className="rounded-md p-1 text-amber-800/60 hover:bg-amber-100/80 hover:text-amber-950"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
