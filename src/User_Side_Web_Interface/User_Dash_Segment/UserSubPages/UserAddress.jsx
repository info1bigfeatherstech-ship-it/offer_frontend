// ============================================
// UserAddress.js - 100% ROBUST VERSION
// ============================================
import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  MapPin, Plus, Home, Briefcase, Star,
  Pencil, Trash2, X, RefreshCw, AlertCircle,
  ChevronRight, ChevronLeft, Loader2, ChevronDown,
  PlusCircle,
  MoreVertical,
} from "lucide-react";

import {
  fetchAddresses, addAddress, updateAddress, deleteAddress,
  clearAddressErrors, selectDefaultAddress, selectOtherAddresses,
  selectAddressLoading, selectAddressError,
} from "../../../components/REDUX_FEATURES/REDUX_SLICES/Useraddressslice";
import {
  validateAddressFormStep2,
  ADDRESS_LINE1_MIN_LEN,
  ADDRESS_LINE_MAX_LEN,
  MAX_FULL_NAME_LEN,
  MAX_FULL_NAME_WORDS,
  validateFullNameClient,
  sanitizeFullNameTyping,
  getCourierStreetUsage,
} from "../../../utils/addressValidation";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const ADDRESS_TYPE_ICON = {
  home: <Home size={15} className="text-[#F7A221]" />,
  work: <Briefcase size={15} className="text-blue-500" />,
  other: <MapPin size={15} className="text-gray-400" />,
};

const EMPTY_FORM = {
  fullName: "", phone: "", houseNumber: "", building: "", floor: "", area: "",
  landmark: "", addressLine1: "", addressLine2: "",
  city: "", state: "", postalCode: "", country: "India",
  addressType: "home", isDefault: false,
  isGift: false, deliveryInstructions: "",
};

// ─────────────────────────────────────────────────────────────────────────────
// Custom Area Modal
// ─────────────────────────────────────────────────────────────────────────────
const CustomAreaModal = ({ isOpen, onClose, onSave }) => {
  const [areaName, setAreaName] = useState("");

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-3xl w-full max-w-md shadow-2xl">
        <div className="p-6">
          <h3 className="text-xl font-black text-gray-900 mb-2">Add Custom Area</h3>
          <p className="text-xs text-gray-500 mb-5">Enter area/locality name not listed in dropdown</p>
          
          <input
            type="text"
            value={areaName}
            onChange={(e) => setAreaName(e.target.value)}
            placeholder="e.g., Green Park Extension"
            className="w-full bg-gray-50 border-2 border-transparent focus:border-black focus:bg-white rounded-2xl px-5 py-3.5 text-sm font-bold outline-none mb-5"
            autoFocus
          />
          
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl border-2 border-gray-200 font-black text-[10px] uppercase tracking-widest hover:border-black transition-all"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (areaName.trim()) {
                  onSave(areaName.trim());
                  setAreaName("");
                  onClose();
                }
              }}
              className="flex-1 py-3 bg-black text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-[#F7A221] hover:text-black transition-all"
            >
              Save Area
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Field — simple input
// ─────────────────────────────────────────────────────────────────────────────
const Field = ({
  label, name, value, onChange, required,
  type = "text", placeholder, maxLength,
  readOnly = false, loading = false,
  error = null,
  inputClassName = "text-gray-600",
}) => (
  <div className="flex flex-col gap-1.5 w-full">
    <label className="text-[11px] font-black uppercase tracking-widest text-gray-800 ml-1">
      {label}{required && <span className="text-red-500 ml-1">*</span>}
      {readOnly && <span className="text-gray-400 ml-2 normal-case tracking-normal font-medium">(auto-filled)</span>}
    </label>
    <div className="relative">
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        readOnly={readOnly}
        aria-invalid={Boolean(error)}
        className={`border-2 rounded-2xl px-5 py-3.5 text-sm font-medium ${inputClassName} placeholder:text-gray-400 placeholder:font-semibold outline-none transition-all w-full
          ${readOnly
            ? "border-transparent bg-gray-100 text-gray-500 cursor-not-allowed"
            : error
              ? "border-red-400 bg-red-50 focus:border-red-500 focus:bg-white"
              : "border-transparent bg-gray-50 focus:border-black focus:bg-white"
          }
          ${loading ? "pr-10" : ""}
        `}
      />
      {loading && (
        <div className="absolute right-4 top-1/2 -translate-y-1/2">
          <Loader2 size={14} className="animate-spin text-gray-400" />
        </div>
      )}
    </div>
    {error ? (
      <p className="text-[11px] font-semibold text-red-600 px-1 leading-snug" role="alert">
        {error}
      </p>
    ) : null}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// AreaDropdown — with "+ Add Custom" button that opens modal
// ─────────────────────────────────────────────────────────────────────────────
const AreaDropdown = ({ value, onChange, options = [], required, onAddCustom, savedCustomAreas = [] }) => {
  const [open, setOpen] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'instant'
    });
  }, []);
  // Merge API options with saved custom areas (deduplicate)
  const allOptions = [...new Set([...options, ...savedCustomAreas])];

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleAddCustom = (customArea) => {
    onAddCustom?.(customArea);
    onChange({ target: { name: "area", value: customArea } });
  };

  return (
    <>
      <div className="flex flex-col gap-1.5 w-full relative" ref={ref}>
        <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">
          Area / Locality {required && <span className="text-red-400 ml-1">*</span>}
        </label>
        
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`bg-gray-50 border-2 rounded-2xl px-5 py-3.5 text-sm font-bold outline-none transition-all w-full text-left flex items-center justify-between
            ${open ? "border-black bg-white" : "border-transparent"}
            ${!value ? "text-gray-400" : "text-gray-900"}
          `}
        >
          <span className="truncate">{value || "Select or add area / locality"}</span>
          <ChevronDown size={16} className={`text-gray-400 transition-transform flex-shrink-0 ${open ? "rotate-180" : ""}`} />
        </button>

        {open && (
          <ul className="absolute top-full left-0 right-0 z-50 mt-1 bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden max-h-56 overflow-y-auto">
            {allOptions.map((opt, i) => (
              <li
                key={i}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange({ target: { name: "area", value: opt } });
                  setOpen(false);
                }}
                className={`px-4 py-3 text-sm cursor-pointer border-b border-gray-100 last:border-b-0 flex items-center gap-2
                  ${value === opt ? "bg-amber-50 font-black text-gray-900" : "text-gray-700 hover:bg-gray-50 font-bold"}
                `}
              >
                <MapPin size={11} className="text-[#F7A221] flex-shrink-0" />
                {opt}
                {savedCustomAreas.includes(opt) && !options.includes(opt) && (
                  <span className="text-[8px] font-black text-[#F7A221] bg-amber-50 px-2 py-0.5 rounded-full ml-auto">Custom</span>
                )}
              </li>
            ))}
            {/* Add Custom Option */}
            <li
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                setShowCustomModal(true);
              }}
              className="px-4 py-3 text-sm cursor-pointer border-t border-gray-200 bg-gray-50 hover:bg-amber-50 flex items-center gap-2 font-bold text-[#F7A221]"
            >
              <PlusCircle size={14} />
              + Add custom area (if not listed)
            </li>
          </ul>
        )}
      </div>

      <CustomAreaModal
        isOpen={showCustomModal}
        onClose={() => setShowCustomModal(false)}
        onSave={handleAddCustom}
      />
    </>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Address Card
// ─────────────────────────────────────────────────────────────────────────────
const AddressCard = ({ address, isDefault, onEdit, onDelete, onSetDefault, isDeleting }) => {
  const typeLabel = address.addressType
    ? address.addressType.charAt(0).toUpperCase() + address.addressType.slice(1).toLowerCase()
    : "Other";
  const addressLine = [
    address.fullName,
    address.phone,
    address.houseNumber,
    address.building,
    address.floor,
    address.area,
    address.landmark,
    address.addressLine1,
    address.addressLine2,
    [address.city, address.state].filter(Boolean).join(", ") +
      (address.postalCode ? ` — ${address.postalCode}` : ""),
  ].filter(Boolean).join(", ");
  const [openMenu, setOpenMenu] = useState(null);

  return (
 <div className="py-3.5 border-b border-gray-100 last:border-b-0">

  <div className="flex items-center gap-3">

    {/* ICON */}
    <div
      className="
        flex items-center justify-center
        shrink-0
        w-10 h-10
        rounded-xl
        bg-gray-100
      "
    >
      {ADDRESS_TYPE_ICON[address.addressType] ||
        ADDRESS_TYPE_ICON.other}
    </div>

    {/* CONTENT */}
    <div className="flex-1 min-w-0">

      {/* SINGLE LINE */}
      <p
        className="
          text-sm
          md:text-lg
          truncate
          text-gray-500
        "
      >
        <span className="font-bold text-gray-900">
          {typeLabel}
        </span>

        {" • "}

        {address.addressLine1 ||
          address.area ||
          address.city}
      </p>

      {/* DEFAULT */}
      {isDefault && (
        <div
          className="
            inline-flex items-center gap-1
            mt-1
            text-[11px]
            font-medium
            text-[#F7A221]
          "
        >
          <Star
            size={10}
            className="fill-[#F7A221] text-[#F7A221]"
          />

          Default
        </div>
      )}
    </div>

    {/* ACTIONS */}
    <div className="relative shrink-0">

      {/* MENU BUTTON */}
      <button
        onClick={(e) => {
          e.stopPropagation();

          setOpenMenu((prev) =>
            prev === address._id ? null : address._id
          );
        }}
        className="
          flex items-center justify-center
          w-9 h-9
          rounded-lg
          hover:bg-gray-100
          transition-colors
          cursor-pointer
        "
      >
        <MoreVertical
          size={17}
          className="text-gray-500"
        />
      </button>

      {/* DROPDOWN */}
      {openMenu === address._id && (
        <div
          className="
            absolute right-0 top-10
            z-20
            w-40
            overflow-hidden
            rounded-xl
            border border-gray-100
            bg-white
            shadow-lg
            py-1
          "
        >

          {/* DEFAULT */}
          {!isDefault && (
            <button
              onClick={(e) => {
                e.stopPropagation();

                onSetDefault(address);

                setOpenMenu(null);
              }}
              className="
                w-full
                flex items-center gap-2
                px-3 py-2.5
                text-left
                text-[11px]
                font-semibold
                text-[#F7A221]
                hover:bg-orange-50
                transition-colors
                cursor-pointer
              "
            >
              <Star size={12} />

              Set Default
            </button>
          )}

          {/* EDIT */}
          <button
            onClick={(e) => {
              e.stopPropagation();

              onEdit(address);

              setOpenMenu(null);
            }}
            className="
              w-full
              flex items-center gap-2
              px-3 py-2.5
              text-left
              text-[14px]
              font-semibold
              text-gray-600
              hover:bg-gray-50
              transition-colors
              cursor-pointer
            "
          >
            <Pencil size={12} />

            Edit
          </button>

          {/* DELETE */}
          <button
            onClick={(e) => {
              e.stopPropagation();

              onDelete(address._id);

              setOpenMenu(null);
            }}
            disabled={isDeleting}
            className="
              w-full
              flex items-center gap-2
              px-3 py-2.5
              text-left
              text-[14px]
              font-semibold
              text-red-500
              hover:bg-red-50
              disabled:opacity-40
              transition-colors
              cursor-pointer
            "
          >
            {isDeleting ? (
              <RefreshCw
                size={12}
                className="animate-spin"
              />
            ) : (
              <Trash2 size={12} />
            )}

            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      )}
    </div>
  </div>
</div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// AddressFormModal - COMPLETE VERSION WITH EDIT MODE FIX
// ─────────────────────────────────────────────────────────────────────────────
const CITY_STATE_FALLBACK = {
  delhi: "Delhi",
  "new delhi": "Delhi",
  "south west delhi": "Delhi",
  "south delhi": "Delhi",
  "north delhi": "Delhi",
  "east delhi": "Delhi",
  "west delhi": "Delhi",
  mumbai: "Maharashtra",
  pune: "Maharashtra",
  nagpur: "Maharashtra",
  thane: "Maharashtra",
  nashik: "Maharashtra",
  bengaluru: "Karnataka",
  bangalore: "Karnataka",
  mysuru: "Karnataka",
  mysore: "Karnataka",
  hyderabad: "Telangana",
  chennai: "Tamil Nadu",
  coimbatore: "Tamil Nadu",
  madurai: "Tamil Nadu",
  kolkata: "West Bengal",
  howrah: "West Bengal",
  ahmedabad: "Gujarat",
  surat: "Gujarat",
  vadodara: "Gujarat",
  rajkot: "Gujarat",
  jaipur: "Rajasthan",
  jodhpur: "Rajasthan",
  udaipur: "Rajasthan",
  lucknow: "Uttar Pradesh",
  kanpur: "Uttar Pradesh",
  noida: "Uttar Pradesh",
  "greater noida": "Uttar Pradesh",
  ghaziabad: "Uttar Pradesh",
  varanasi: "Uttar Pradesh",
  agra: "Uttar Pradesh",
  gurugram: "Haryana",
  gurgaon: "Haryana",
  faridabad: "Haryana",
  chandigarh: "Chandigarh",
  bhopal: "Madhya Pradesh",
  indore: "Madhya Pradesh",
  patna: "Bihar",
  ranchi: "Jharkhand",
  bhubaneswar: "Odisha",
  guwahati: "Assam",
  kochi: "Kerala",
  thiruvananthapuram: "Kerala",
  dehradun: "Uttarakhand",
  amritsar: "Punjab",
  ludhiana: "Punjab",
  jammu: "Jammu and Kashmir",
  srinagar: "Jammu and Kashmir",
  raipur: "Chhattisgarh",
  visakhapatnam: "Andhra Pradesh",
  vijayawada: "Andhra Pradesh",
};

const AddressFormModal = ({ initial, onSubmit, onClose, isSaving, error }) => {
  const [form, setForm] = useState(() => {
    const merged = { ...EMPTY_FORM, ...initial };
    if (!merged.addressLine1 && (merged.houseNumber || merged.building || merged.floor)) {
      merged.addressLine1 = [merged.houseNumber, merged.building, merged.floor]
        .filter(Boolean)
        .join(", ");
    }
    if (!merged.addressLine2 && merged.area) {
      merged.addressLine2 = merged.area;
    }
    return merged;
  });
  const [step, setStep] = useState(1);
  const [formError, setFormError] = useState(null);
  const [fullNameFieldError, setFullNameFieldError] = useState(null);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [stateLoading, setStateLoading] = useState(false);
  const [areaOptions, setAreaOptions] = useState([]);
  const [savedCustomAreas, setSavedCustomAreas] = useState([]);
  const [isPincodeFetched, setIsPincodeFetched] = useState(false);
  const cityLookupTimerRef = useRef(null);
  const courierUsage = useMemo(() => getCourierStreetUsage(form), [form]);

  // On edit mode: if address has pincode, fetch its areas on mount
  useEffect(() => {
    if (initial?.postalCode && initial.postalCode.length === 6 && !isPincodeFetched) {
      fetchPincodeDetails(initial.postalCode, true);
    }
  }, [initial?.postalCode]);

  // Lock body scroll & clear city lookup timer
  useEffect(() => {
    const sw = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    document.body.style.paddingRight = `${sw}px`;
    return () => {
      document.body.style.overflow = "unset";
      document.body.style.paddingRight = "0px";
      if (cityLookupTimerRef.current) clearTimeout(cityLookupTimerRef.current);
    };
  }, []);

  const lookupStateFromCity = useCallback(async (cityInput) => {
    const trimmed = String(cityInput || "").trim();
    if (trimmed.length < 3) return;

    const fallbackState = CITY_STATE_FALLBACK[trimmed.toLowerCase()];
    if (fallbackState) {
      setForm((p) => ({ ...p, state: fallbackState }));
      return;
    }

    setStateLoading(true);
    try {
      const res = await fetch(
        `https://api.postalpincode.in/postoffice/${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      if (data?.[0]?.Status === "Success" && Array.isArray(data[0].PostOffice)) {
        const postOffices = data[0].PostOffice;
        const exactDistrictMatch = postOffices.find(
          (po) => String(po.District || "").trim().toLowerCase() === trimmed.toLowerCase()
        );
        const matchedState = (exactDistrictMatch || postOffices[0])?.State;
        if (matchedState) {
          setForm((p) => ({ ...p, state: matchedState }));
        }
      }
    } catch {
      /* keep user-editable state if lookup fails */
    } finally {
      setStateLoading(false);
    }
  }, []);

  const fetchPincodeDetails = async (pincode, isEditMode = false) => {
    if (pincode.length !== 6) return;

    setPincodeLoading(true);
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
      const data = await res.json();

      if (data[0]?.Status === "Success") {
        const postOffices = data[0].PostOffice || [];
        const firstPO = postOffices[0];

        // Get unique area names
        const uniqueAreas = [...new Set(postOffices.map((po) => po.Name))];
        setAreaOptions(uniqueAreas);

        // In edit mode: preserve existing area if it's not in the new options
        // but still update city/state
        setForm((p) => {
          const updatedForm = {
            ...p,
            postalCode: pincode,
            city: firstPO.District || p.city,
            state: firstPO.State || p.state,
          };
          
          // Only auto-select area if:
          // 1. Not in edit mode, OR
          // 2. In edit mode but current area is empty
          // 3. In edit mode but current area is NOT in the new area options (preserve custom)
          if (!isEditMode) {
            updatedForm.area = p.area || uniqueAreas[0] || "";
          } else if (!p.area) {
            updatedForm.area = uniqueAreas[0] || "";
          }
          // If p.area exists and is custom (not in new options), keep it
          
          return updatedForm;
        });

        setIsPincodeFetched(true);
        
        if (!isEditMode) {
          toast.success(`📍 ${firstPO.District}, ${firstPO.State}`, { autoClose: 2000 });
        }
      } else {
        setAreaOptions([]);
        if (!isEditMode) toast.error("Invalid pincode — please check");
      }
    } catch (err) {   console.warn("[Pincode] API unavailable, manual mode:", err.message);   setAreaOptions([]);   if (!isEditMode) {     toast.warn("📍 Pincode lookup unavailable — please fill city & state manually", {       autoClose: 4000,     });   } } finally {
      setPincodeLoading(false);
    }
  };

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormError(null);

    if (name === "phone") {
      const v = value.replace(/\D/g, "");
      if (v.length <= 10) setForm((p) => ({ ...p, phone: v }));
      return;
    }

    if (name === "fullName") {
      const v = sanitizeFullNameTyping(value);
      setForm((p) => ({ ...p, fullName: v }));
      setFullNameFieldError(v.trim() ? validateFullNameClient(v) : null);
      return;
    }

    if (name === "city") {
      setForm((p) => ({ ...p, city: value }));
      if (cityLookupTimerRef.current) clearTimeout(cityLookupTimerRef.current);
      if (value.trim().length >= 3) {
        cityLookupTimerRef.current = setTimeout(() => {
          lookupStateFromCity(value);
        }, 450);
      }
      return;
    }

    setForm((p) => ({ ...p, [name]: value }));
  }, [lookupStateFromCity]);

  const handlePincodeChange = async (value) => {
    if (!/^\d*$/.test(value)) return;
    setForm((p) => ({ ...p, postalCode: value }));
    setIsPincodeFetched(false);
    
    if (value.length === 6) {
      await fetchPincodeDetails(value, false);
    } else {
      setAreaOptions([]);
    }
  };

  const handleAddCustomArea = (customArea) => {
    // Save to state
    setSavedCustomAreas(prev => {
      if (!prev.includes(customArea)) {
        return [...prev, customArea];
      }
      return prev;
    });
    
    // Also add to options temporarily
    setAreaOptions(prev => {
      if (!prev.includes(customArea)) {
        return [...prev, customArea];
      }
      return prev;
    });
  };

  const toggleBoolean = (key) => setForm((p) => ({ ...p, [key]: !p[key] }));
  const setType = (type) => setForm((p) => ({ ...p, addressType: type }));

  // Validation (pure — callers set formError / step)
  const validateStep = (s) => {
    if (s === 1) {
      const nameErr = validateFullNameClient(form.fullName);
      if (nameErr) return nameErr;
      const digits = String(form.phone || "").replace(/\D/g, "");
      if (digits.length !== 10) return "Phone must be exactly 10 digits";
      if (!/^\d{6}$/.test(form.postalCode)) return "Pincode must be 6 digits";
      // if (!form.city) return "Invalid pincode — city not found";
    }
    if (s === 2) {
      const r = validateAddressFormStep2(form);
      if (!r.ok) return r.message;
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setFormError(err);
      if (step === 1) {
        setFullNameFieldError(validateFullNameClient(form.fullName));
      }
      return;
    }
    setFormError(null);
    setFullNameFieldError(null);
    setStep((prev) => prev + 1);
  };

  const handleFinalSubmit = (e) => {
    e.preventDefault();
    const err1 = validateStep(1);
    if (err1) {
      setFormError(err1);
      setFullNameFieldError(validateFullNameClient(form.fullName));
      setStep(1);
      return;
    }
    const err2 = validateStep(2);
    if (err2) {
      setFormError(err2);
      setStep(2);
      return;
    }
    setFormError(null);
    setFullNameFieldError(null);

    const payload = { ...form };
    // Wipe-safe: never send empty legacy structured fields (preserves old DB values on edit).
    ["houseNumber", "building", "floor", "area"].forEach((k) => {
      if (!String(payload[k] ?? "").trim()) delete payload[k];
    });
    Object.keys(payload).forEach((k) => {
      if (payload[k] === "") payload[k] = null;
    });
    onSubmit(payload);
  };

  const handleClose = () => {
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative bg-white rounded-[40px] w-full max-w-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">

        {/* Step indicator */}
        <div className="px-8 pt-8 pb-4 flex items-center justify-between border-b border-gray-50 flex-shrink-0">
          <div className="flex items-center gap-3">
            {[1, 2, 3].map((s) => (
              <div key={s} className={`h-1.5 w-8 rounded-full transition-all duration-500 ${step >= s ? "bg-black" : "bg-gray-100"}`} />
            ))}
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <h2 className="text-2xl font-black text-gray-900 mb-6">
            {step === 1 && "Who's receiving this?"}
            {step === 2 && "Where should we deliver?"}
            {step === 3 && "Final preferences"}
          </h2>

          {(formError || error) &&
            !(step === 2 && courierUsage.overLimit && /too long for courier/i.test(String(formError || ""))) && (
            <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-2xl px-4 py-3 mb-6">
              <AlertCircle size={16} className="text-red-500 flex-shrink-0" />
              <p className="text-xs font-bold text-red-700">
                {formError || error?.message || "Something went wrong"}
              </p>
            </div>
          )}

          <div className="space-y-5">

            {/* ── Step 1: Personal Info + Pincode ── */}
            {step === 1 && (
              <>
                <Field
                  label="Full Name" name="fullName" value={form.fullName}
                  onChange={handleChange} required placeholder="Ravi Kumar"
                  maxLength={MAX_FULL_NAME_LEN}
                  error={fullNameFieldError}
                  inputClassName="text-gray-900"
                />
                <p className={`text-[10px] -mt-3 px-1 ${fullNameFieldError ? "text-red-500" : "text-gray-400"}`}>
                  English letters only — 1 to {MAX_FULL_NAME_WORDS} words (first, middle, last). No numbers or symbols.
                </p>
                <Field
                  label="Phone Number" name="phone" value={form.phone}
                  onChange={handleChange} required type="tel"
                  placeholder="10-digit mobile number"
                />

                {/* Pincode */}
                <Field
                  label="Pincode" name="postalCode" value={form.postalCode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  required placeholder="6-digit pincode" maxLength={6}
                  loading={pincodeLoading}
                />

                {/* Preview of detected location */}
                {form.city && form.state && !pincodeLoading && (
                  <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-2xl px-4 py-3">
                    <MapPin size={14} className="text-green-500 flex-shrink-0" />
                    <p className="text-xs text-green-700 font-bold">
                      {form.city}, {form.state}
                      {areaOptions.length > 0 && (
                        <span className="text-green-500 font-medium ml-2">
                          · {areaOptions.length} area{areaOptions.length > 1 ? "s" : ""} available
                        </span>
                      )}
                    </p>
                  </div>
                )}
              </>
            )}

            {/* ── Step 2: Address Details ── */}
            {step === 2 && (
              <div className="space-y-5">
                <Field
                  label="Address Line 1"
                  name="addressLine1"
                  value={form.addressLine1}
                  onChange={handleChange}
                  required
                  maxLength={ADDRESS_LINE_MAX_LEN}
                  placeholder="House No. / Flat No. / Building Name"
                />

                <Field
                  label="Address Line 2"
                  name="addressLine2"
                  value={form.addressLine2}
                  onChange={handleChange}
                  required
                  maxLength={ADDRESS_LINE_MAX_LEN}
                  placeholder="Street / Road / Colony / Area / Village"
                />

                <Field
                  label="Landmark (Optional)"
                  name="landmark"
                  value={form.landmark}
                  onChange={handleChange}
                  placeholder="Near School, Temple, Hospital, etc."
                  maxLength={150}
                />

                <div className="grid grid-cols-2 gap-4">
                  {/* City / District - auto-filled from PIN code, editable */}
                  <Field
                    label="City / District"
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    required
                    placeholder="Auto-filled from PIN code"
                  />

                  {/* Pincode - editable, re-triggers auto-fill */}
                  <Field
                    label="Pincode"
                    name="postalCode"
                    value={form.postalCode}
                    onChange={(e) => handlePincodeChange(e.target.value)}
                    required
                    placeholder="400001"
                    maxLength={6}
                    loading={pincodeLoading}
                  />
                </div>

                {/* State - auto-filled from PIN code & re-auto-filled when City is edited */}
                <Field
                  label="State"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  required
                  placeholder="Auto-filled from PIN / City"
                  loading={stateLoading}
                />
              </div>
            )}

            {/* ── Step 3: Preferences ── */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Address Type
                  </label>
                  <div className="flex gap-2">
                    {["home", "work", "other"].map((t) => (
                      <button
                        key={t} type="button" onClick={() => setType(t)}
                        className={`flex-1 py-4 rounded-2xl border-2 font-black text-[10px] uppercase tracking-widest transition-all cursor-pointer ${
                          form.addressType === t
                            ? "bg-black text-white border-black"
                            : "bg-gray-50 text-gray-400 border-transparent hover:border-gray-200"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <Field
                  label="Delivery Instructions" name="deliveryInstructions"
                  value={form.deliveryInstructions} onChange={handleChange}
                  placeholder="Ring bell / Leave at door / Call on arrival (optional)"
                />

                <div className="bg-gray-50 p-6 rounded-3xl space-y-4">
                  {[
                    { key: "isDefault", label: "Set as Default Address", color: "bg-black" },
                    { key: "isGift", label: "Is this a gift? 🎁", color: "bg-[#F7A221]" },
                  ].map(({ key, label, color }) => (
                    <div key={key} className="flex items-center justify-between cursor-pointer" onClick={() => toggleBoolean(key)}>
                      <span className="text-xs font-black text-gray-600 uppercase tracking-widest">{label}</span>
                      <div className={`w-10 h-6 rounded-full relative transition-colors ${form[key] ? color : "bg-gray-200"}`}>
                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${form[key] ? "translate-x-5" : "translate-x-1"}`} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Address summary before save */}
                <div className="bg-amber-50 border border-amber-100 rounded-3xl p-5 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-3">Delivery Summary</p>
                  <p className="text-sm font-black text-gray-900">{form.fullName}</p>
                  <p className="text-xs text-gray-500 font-medium">
                    {[form.addressLine1, form.addressLine2, form.landmark, form.houseNumber, form.building, form.floor, form.area]
                      .filter(Boolean).join(", ")}
                  </p>
                  <p className="text-xs font-bold text-gray-700">
                    {form.city}{form.state ? `, ${form.state}` : ""} — {form.postalCode}
                  </p>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Footer */}
        <div className="px-8 py-5 bg-gray-50 border-t border-gray-100 flex-shrink-0 space-y-2">
          {step === 2 && (
            <div className="flex flex-col items-end gap-0.5 px-0.5">
              <p
                className={`text-[10px] font-bold tabular-nums tracking-wide ${
                  courierUsage.overLimit
                    ? "text-red-600"
                    : courierUsage.remaining <= 30
                      ? "text-amber-700"
                      : "text-gray-400"
                }`}
              >
                {courierUsage.combinedLength}/{courierUsage.max} Characters
              </p>
              {courierUsage.overLimit && (
                <p className="text-[11px] font-bold text-red-600">
                  Shorten address to continue
                </p>
              )}
            </div>
          )}
          <div className="flex gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-6 py-4 rounded-2xl border-2 border-gray-200 font-black text-[10px] uppercase tracking-widest hover:border-black transition-all cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={step === 2 && courierUsage.overLimit}
                className="flex-1 py-4 bg-black text-white rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-black disabled:hover:text-white"
              >
                Continue <ChevronRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isSaving || courierUsage.overLimit}
                className="flex-1 py-4 bg-black text-white rounded-2xl font-black text-[10px] uppercase tracking-widest disabled:opacity-50 hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                {isSaving ? "Saving..." : initial ? "Update Address" : "Save Address"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// UserAddress — Main Component
// ─────────────────────────────────────────────────────────────────────────────
const UserAddress = () => {
  const dispatch = useDispatch();
  const defaultAddress = useSelector(selectDefaultAddress);
  const otherAddresses = useSelector(selectOtherAddresses);
  const loading = useSelector(selectAddressLoading);
  const error = useSelector(selectAddressError);

  const [modalOpen, setModalOpen] = useState(false);
  const [editAddress, setEditAddress] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    dispatch(fetchAddresses());
    return () => dispatch(clearAddressErrors());
  }, [dispatch]);

  const openAdd = () => { setEditAddress(null); setModalOpen(true); dispatch(clearAddressErrors()); };
  const openEdit = (a) => { setEditAddress(a); setModalOpen(true); dispatch(clearAddressErrors()); };
  const closeModal = () => { setModalOpen(false); setEditAddress(null); };

  const handleSubmit = async (formData) => {
    try {
      if (editAddress) {
        await dispatch(updateAddress({ id: editAddress._id, ...formData })).unwrap();
        toast.success("Address updated!", { theme: "dark" });
      } else {
        await dispatch(addAddress(formData)).unwrap();
        toast.success("Address added!", { theme: "dark" });
      }
      closeModal();
    } catch (e) {
      const detail =
        Array.isArray(e?.errors) && e.errors.length
          ? e.errors.map((x) => x.message).filter(Boolean).join(" ")
          : "";
      toast.error(detail || e?.message || "Failed to save address", { theme: "dark" });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this address?")) return;
    setDeletingId(id);
    try {
      await dispatch(deleteAddress(id)).unwrap();
      toast.success("Address removed", { theme: "dark" });
    } catch (e) {
      toast.error(e?.message || "Failed to delete", { theme: "dark" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSetDefault = async (addr) => {
    try {
      await dispatch(updateAddress({ id: addr._id, isDefault: true })).unwrap();
      toast.success("Default address updated", { theme: "dark" });
    } catch (e) {
      toast.error(e?.message || "Failed to set default", { theme: "dark" });
    }
  };

  const allCount = (defaultAddress ? 1 : 0) + otherAddresses.length;

  return (
    <div className="max-w-6xl mx-auto py-10 px-4">
      <div className="mb-6">
        <h1 className="text-lg md:text-xl font-semibold text-gray-900">My addresses</h1>
        <button
          type="button"
          onClick={openAdd}
          className="mt-2 text-sm font-normal text-[#4CAF50] hover:underline cursor-pointer"
        >
          + Add new address
        </button>
      </div>

      {error.fetch && (
        <div className="mb-6 flex items-center gap-3 bg-red-50 border border-red-100 rounded-2xl px-5 py-4">
          <AlertCircle size={16} className="text-red-400 flex-shrink-0" />
          <p className="text-xs font-bold text-red-700 flex-1">{error.fetch.message || "Failed to load"}</p>
          <button onClick={() => dispatch(fetchAddresses())} className="text-[10px] font-black uppercase text-red-500 hover:text-red-700 cursor-pointer">Retry</button>
        </div>
      )}

      {loading.fetch ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-12 bg-gray-50 rounded-lg animate-pulse" />)}
        </div>
      ) : allCount === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-6 text-center">
          <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center">
            <MapPin size={40} className="text-gray-300" />
          </div>
          <h3 className="font-black text-gray-900 text-xl">No addresses yet</h3>
          <button onClick={openAdd} className="bg-black text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer">
            <Plus size={16} className="inline mr-2" /> Add Address
          </button>
        </div>
      ) : (
        <div className="flex flex-col">
          {defaultAddress && (
            <AddressCard address={defaultAddress} isDefault onEdit={openEdit} onDelete={handleDelete} onSetDefault={handleSetDefault} isDeleting={deletingId === defaultAddress._id} />
          )}
          {otherAddresses.map((addr) => (
            <AddressCard key={addr._id} address={addr} isDefault={false} onEdit={openEdit} onDelete={handleDelete} onSetDefault={handleSetDefault} isDeleting={deletingId === addr._id} />
          ))}
        </div>
      )}

      {modalOpen && (
        <AddressFormModal
          initial={editAddress}
          onSubmit={handleSubmit}
          onClose={closeModal}
          isSaving={loading.add || loading.update}
          error={error.add || error.update}
        />
      )}
    </div>
  );
};

export { AddressFormModal };
export default UserAddress;
