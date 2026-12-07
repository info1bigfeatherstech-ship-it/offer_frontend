const AuthPageShell = ({
  children,
  className = ""
}) => <div
  className={`fixed inset-0 z-0 overflow-y-auto overscroll-contain bg-slate-50 ${className}`}
>
    <div className="min-h-full w-full px-4 py-8 sm:py-10">{children}</div>
  </div>;
var stdin_default = AuthPageShell;
export {
  AuthPageShell,
  stdin_default as default
};
