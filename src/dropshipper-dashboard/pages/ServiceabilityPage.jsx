import { useNavigate } from "react-router-dom";
import { AddressServiceabilityChecker } from "../components/shipping/AddressServiceabilityChecker";
import { Badge } from "../components/ui/badge";
import { ArrowLeft, Truck } from "lucide-react";
const ServiceabilityPage = () => {
  const navigate = useNavigate();
  return <div className="space-y-5">
      {
    /* Top Header with Breadcrumb and Quick Navigation */
  }
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
    onClick={() => navigate("/dropshipper/orders")}
    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600 transition-colors mb-2"
  >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Orders</span>
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-[1.35rem] font-semibold tracking-tight text-slate-900">
              Serviceability & Rates
            </h2>
            <Badge variant="secondary" className="font-semibold text-brand-700 bg-brand-50 border-brand-200">
              Live Carrier Network
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Check real-time pincode courier coverage, transit TAT, and compare Prepaid vs COD freight charges before placing orders.
          </p>
        </div>
      </div>

      {
    /* Main Serviceability Checker Component */
  }
      <AddressServiceabilityChecker />
    </div>;
};
var stdin_default = ServiceabilityPage;
export {
  ServiceabilityPage,
  stdin_default as default
};
