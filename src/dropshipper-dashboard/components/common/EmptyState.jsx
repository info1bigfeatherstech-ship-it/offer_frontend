import { PackageOpen } from "lucide-react";
const EmptyState = ({
  icon,
  title,
  description,
  actionLabel,
  onAction
}) => {
  return <div className="flex flex-col items-center justify-center text-center p-12 bg-white border border-dashed border-slate-200 rounded-2xl my-6">
      <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-brand-600 flex items-center justify-center mb-4">
        {icon || <PackageOpen className="w-7 h-7" />}
      </div>
      <h3 className="text-lg font-semibold text-slate-900 mb-1">
        {title}
      </h3>
      <p className="text-sm text-slate-500 max-w-sm mb-6">
        {description}
      </p>
      {actionLabel && onAction && <button
    onClick={onAction}
    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-brand-600 hover:bg-brand-700 text-white shadow-soft transition-all focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
  >
          {actionLabel}
        </button>}
    </div>;
};
export {
  EmptyState
};
