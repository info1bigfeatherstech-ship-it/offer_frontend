const AuthPageShell = ({
  children,
  className = ""
}) => <div
  className={`dropshipper-shell fixed inset-0 z-0 overflow-y-auto overscroll-contain bg-[#F5F7FA] ${className}`}
>
    <div className="min-h-full w-full px-4 py-8 sm:py-10">{children}</div>
  </div>;
var stdin_default = AuthPageShell;
export {
  AuthPageShell,
  stdin_default as default
};
