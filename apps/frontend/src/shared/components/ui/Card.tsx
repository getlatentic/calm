import { HTMLAttributes, forwardRef } from "react";
import { twMerge } from "tailwind-merge";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "glass" | "plain";
  padding?: "none" | "sm" | "md" | "lg";
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    { className, variant = "default", padding = "md", children, ...props },
    ref
  ) => {
    const variants = {
      default: "bg-white border border-(--line) shadow-md shadow-black/5",
      glass:
        "bg-white/80 backdrop-blur-md border border-white/40 shadow-xl shadow-black/5",
      plain: "bg-transparent border-none shadow-none",
    };

    const paddings = {
      none: "p-0",
      sm: "p-4",
      md: "p-6",
      lg: "p-8",
    };

    return (
      <div
        ref={ref}
        className={twMerge(
          "rounded-2xl transition-all duration-300",
          variants[variant],
          paddings[padding],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";

export const CardHeader = ({
  className,
  children,
}: HTMLAttributes<HTMLDivElement>) => (
  <div className={twMerge("flex flex-col gap-1 mb-4", className)}>
    {children}
  </div>
);

export const CardTitle = ({
  className,
  children,
}: HTMLAttributes<HTMLHeadingElement>) => (
  <h3
    className={twMerge(
      "text-lg font-display font-semibold text-(--ink)",
      className
    )}
  >
    {children}
  </h3>
);

export const CardDescription = ({
  className,
  children,
}: HTMLAttributes<HTMLParagraphElement>) => (
  <p className={twMerge("text-sm text-(--muted)", className)}>{children}</p>
);
export const CardContent = ({
  className,
  children,
}: HTMLAttributes<HTMLDivElement>) => (
  <div className={twMerge("", className)}>{children}</div>
);
