import { cn } from "@/lib/utils";

interface FormAlertProps {
  variant: "error" | "success";
  children: string;
}

export default function FormAlert({ variant, children }: FormAlertProps) {
  return (
    <p
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        variant === "error"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
      )}
    >
      {children}
    </p>
  );
}
