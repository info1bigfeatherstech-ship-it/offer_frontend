import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Loader2,
  IndianRupee,
  CalendarDays,
  BellRing,
  ShoppingBag,
  DoorOpen,
  Save,
  RefreshCw,
} from "lucide-react";
import {
  getDropshipperSettings,
  updateDropshipperSettings,
} from "../../../../SERVICES/adminDropshipperApi";
import { selectAdminUser } from "../../ADMIN_REDUX_MANAGEMENT/adminAuthSlice";
import { ROLES } from "../../roles";
import { apiErrorMessage, formatDateTime } from "./dropshipperFormat";

function formatDurationLabel(months) {
  const m = Math.max(1, Math.floor(Number(months) || 12));
  if (m % 12 === 0) {
    const y = m / 12;
    return y === 1 ? "1 year" : `${y} years`;
  }
  return m === 1 ? "1 month" : `${m} months`;
}

function FieldShell({ icon: Icon, title, hint, children, badge }) {
  return (
    <div className="rounded-2xl border border-gray-200/90 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Icon size={16} />
            </span>
          ) : null}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900">{title}</p>
            {hint ? <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{hint}</p> : null}
          </div>
        </div>
        {badge ? (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
            {badge}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

const inputClass =
  "mt-2 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60";

const DropshipperSettingsTab = () => {
  const adminUser = useSelector(selectAdminUser);
  const canWrite = String(adminUser?.role || "").toLowerCase() === ROLES.ADMIN;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feeInput, setFeeInput] = useState("");
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [durationMonths, setDurationMonths] = useState("12");
  const [minOrdersPerMonth, setMinOrdersPerMonth] = useState("0");
  const [expiryWarningDays, setExpiryWarningDays] = useState("0");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [saved, setSaved] = useState({
    fee: "",
    open: true,
    duration: "12",
    minOrders: "0",
    warnDays: "0",
  });

  const applySettings = (settings = {}) => {
    const fee =
      settings.subscriptionAmountInr == null ? "" : String(settings.subscriptionAmountInr);
    const open = settings.registrationOpen !== false;
    const duration = String(
      settings.subscriptionDurationMonths != null
        ? settings.subscriptionDurationMonths
        : (Number(settings.subscriptionYears) || 1) * 12
    );
    const minOrders = String(
      settings.minOrdersPerMonth != null ? settings.minOrdersPerMonth : 0
    );
    const warnDays = String(
      settings.expiryWarningDays != null ? settings.expiryWarningDays : 0
    );
    setFeeInput(fee);
    setRegistrationOpen(open);
    setDurationMonths(duration);
    setMinOrdersPerMonth(minOrders);
    setExpiryWarningDays(warnDays);
    setUpdatedAt(settings.updatedAt || null);
    setSaved({ fee, open, duration, minOrders, warnDays });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDropshipperSettings();
      applySettings(data?.settings || {});
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load dropshipper settings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const parsedFee = Number(String(feeInput).replace(/,/g, "").trim());
  const feeValid = Number.isFinite(parsedFee) && parsedFee >= 1 && parsedFee <= 1000000;
  const parsedDuration = Math.floor(Number(durationMonths));
  const durationValid =
    Number.isFinite(parsedDuration) && parsedDuration >= 1 && parsedDuration <= 120;
  const parsedMinOrders = Math.floor(Number(minOrdersPerMonth));
  const minOrdersValid =
    Number.isFinite(parsedMinOrders) && parsedMinOrders >= 0 && parsedMinOrders <= 1000;
  const parsedWarnDays = Math.floor(Number(expiryWarningDays));
  const warnDaysValid =
    Number.isFinite(parsedWarnDays) && parsedWarnDays >= 0 && parsedWarnDays <= 90;

  const dirty =
    feeInput !== saved.fee ||
    registrationOpen !== saved.open ||
    durationMonths !== saved.duration ||
    minOrdersPerMonth !== saved.minOrders ||
    expiryWarningDays !== saved.warnDays;

  const formValid = feeValid && durationValid && minOrdersValid && warnDaysValid;

  const handleSave = async () => {
    if (!canWrite || saving) return;
    if (!feeValid) {
      toast.error("Subscription fee must be between 1 and 10,00,000 INR");
      return;
    }
    if (!durationValid) {
      toast.error("Duration must be between 1 and 120 months");
      return;
    }
    if (!minOrdersValid) {
      toast.error("Min orders/month must be between 0 and 1000 (0 = off)");
      return;
    }
    if (!warnDaysValid) {
      toast.error("Expiry warning days must be between 0 and 90 (0 = off)");
      return;
    }
    setSaving(true);
    try {
      const data = await updateDropshipperSettings({
        subscriptionAmountInr: parsedFee,
        registrationOpen,
        subscriptionDurationMonths: parsedDuration,
        minOrdersPerMonth: parsedMinOrders,
        expiryWarningDays: parsedWarnDays,
      });
      applySettings(data?.settings || {});
      toast.success(data?.message || "Dropshipper settings updated");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save dropshipper settings"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading dropshipper settings…
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Dropshipper settings</h3>
          <p className="mt-1 max-w-2xl text-sm text-gray-500">
            Fee and duration apply to new activations and renewals. Warning features stay off
            until min orders or expiry warning days are set above 0.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading || saving}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Reload
        </button>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          <button type="button" onClick={load} className="ml-3 font-semibold underline">
            Retry
          </button>
        </div>
      ) : null}

      {!canWrite ? (
        <p className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Only an admin can change subscription policy settings.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FieldShell
          icon={IndianRupee}
          title="Subscription fee"
          hint="Charged on partner registration and renewals."
          badge="INR"
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-[calc(0.5rem+2px)] text-sm font-semibold text-gray-400">
              ₹
            </span>
            <input
              type="text"
              inputMode="decimal"
              disabled={!canWrite || saving}
              value={feeInput}
              onChange={(event) => {
                const next = event.target.value.replace(/[^\d.]/g, "");
                const [whole, ...rest] = next.split(".");
                setFeeInput(rest.length ? `${whole}.${rest.join("")}` : whole);
              }}
              className={`${inputClass} pl-8`}
              placeholder="800"
            />
          </div>
          {feeInput && !feeValid ? (
            <p className="mt-1.5 text-xs text-red-600">Enter an amount from 1 to 10,00,000.</p>
          ) : (
            <p className="mt-1.5 text-xs text-gray-400">Typical joining fee for the partner portal.</p>
          )}
        </FieldShell>

        <FieldShell
          icon={CalendarDays}
          title="Duration"
          hint="Billing period for new activations and renewals only."
          badge={durationValid ? formatDurationLabel(parsedDuration) : "months"}
        >
          <input
            type="number"
            min={1}
            max={120}
            step={1}
            disabled={!canWrite || saving}
            value={durationMonths}
            onChange={(event) => setDurationMonths(event.target.value.replace(/[^\d]/g, ""))}
            className={inputClass}
          />
          {!durationValid ? (
            <p className="mt-1.5 text-xs text-red-600">Enter 1–120 months.</p>
          ) : (
            <p className="mt-1.5 text-xs text-gray-400">
              Existing partners keep their current expiry until they renew.
            </p>
          )}
        </FieldShell>

        <FieldShell
          icon={ShoppingBag}
          title="Min orders / month"
          hint="0 disables the check. Partners below the threshold get reminders after 7 days from activation."
          badge={parsedMinOrders > 0 ? "On" : "Off"}
        >
          <input
            type="number"
            min={0}
            max={1000}
            step={1}
            disabled={!canWrite || saving}
            value={minOrdersPerMonth}
            onChange={(event) => setMinOrdersPerMonth(event.target.value.replace(/[^\d]/g, ""))}
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-gray-400">
            Counted in the UTC calendar month (excludes cancelled / payment failed). Reminders start 7 days after first activation.
          </p>
        </FieldShell>

        <FieldShell
          icon={BellRing}
          title="Expiry warning days"
          hint="Warn partners whose subscription ends within this many days."
          badge={parsedWarnDays > 0 ? "On" : "Off"}
        >
          <input
            type="number"
            min={0}
            max={90}
            step={1}
            disabled={!canWrite || saving}
            value={expiryWarningDays}
            onChange={(event) => setExpiryWarningDays(event.target.value.replace(/[^\d]/g, ""))}
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-gray-400">
            Triggers dashboard banner, email, and admin WhatsApp warn link.
          </p>
        </FieldShell>
      </div>

      <div className="rounded-2xl border border-gray-200/90 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <DoorOpen size={16} />
            </span>
            <div>
              <p className="text-sm font-semibold text-gray-900">Registration open</p>
              <p className="mt-0.5 text-xs text-gray-500">
                When off, the partner portal rejects new applications.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`text-xs font-bold ${
                registrationOpen ? "text-emerald-700" : "text-gray-400"
              }`}
            >
              {registrationOpen ? "Open" : "Closed"}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={registrationOpen}
              disabled={!canWrite || saving}
              onClick={() => setRegistrationOpen((open) => !open)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                registrationOpen ? "bg-emerald-600" : "bg-gray-300"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  registrationOpen ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <p className="text-xs text-gray-400">
          {updatedAt ? `Last updated ${formatDateTime(updatedAt)}` : "Not saved yet"}
          {dirty ? <span className="ml-2 font-semibold text-amber-700">Unsaved changes</span> : null}
        </p>
        {canWrite ? (
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || !formValid || saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? "Saving…" : "Save settings"}
          </button>
        ) : null}
      </div>
    </div>
  );
};

export default DropshipperSettingsTab;
