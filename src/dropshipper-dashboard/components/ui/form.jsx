import * as React from "react";
import { cn } from "../../lib/utils";
const FormItem = React.forwardRef(({ className, ...props }, ref) => {
  return <div ref={ref} className={cn("space-y-1.5", className)} {...props} />;
});
FormItem.displayName = "FormItem";
const FormLabel = React.forwardRef(({ className, ...props }, ref) => {
  return <label
    ref={ref}
    className={cn(
      "block text-xs font-semibold text-slate-700 uppercase tracking-wider",
      className
    )}
    {...props}
  />;
});
FormLabel.displayName = "FormLabel";
const FormControl = React.forwardRef(({ ...props }, ref) => {
  return <div ref={ref} {...props} />;
});
FormControl.displayName = "FormControl";
const FormDescription = React.forwardRef(({ className, ...props }, ref) => {
  return <p
    ref={ref}
    className={cn("text-[11px] text-slate-400 leading-normal", className)}
    {...props}
  />;
});
FormDescription.displayName = "FormDescription";
const FormMessage = React.forwardRef(({ className, children, ...props }, ref) => {
  if (!children) return null;
  return <p
    ref={ref}
    className={cn("text-xs font-medium text-rose-500 flex items-center gap-1 mt-1", className)}
    {...props}
  >
      {children}
    </p>;
});
FormMessage.displayName = "FormMessage";
export {
  FormControl,
  FormDescription,
  FormItem,
  FormLabel,
  FormMessage
};
