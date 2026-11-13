import Link, { type LinkProps } from "next/link";
import React from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "dangerSolid";

export type ButtonSize = "md" | "sm" | "icon" | "icon-sm";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-white text-neutral-950 border-white hover:bg-neutral-200 hover:border-neutral-200 disabled:bg-neutral-800 disabled:border-neutral-800/60 disabled:text-neutral-500",
  secondary:
    "bg-neutral-950 text-neutral-200 border-neutral-800/60 hover:bg-neutral-900 hover:text-white hover:border-neutral-600 disabled:opacity-50",
  ghost:
    "bg-transparent text-neutral-400 border-transparent hover:text-white hover:bg-neutral-900/60 disabled:opacity-50",
  danger:
    "bg-neutral-950 text-red-400 border-red-500/30 hover:bg-red-500/10 hover:border-red-500/50 hover:text-red-300 disabled:opacity-50",
  dangerSolid:
    "bg-red-600 text-white border-red-600 hover:bg-red-700 hover:border-red-700 disabled:opacity-50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: "h-9 px-4 text-sm gap-2",
  sm: "h-8 px-3 text-xs gap-1.5",
  icon: "h-9 w-9 p-0",
  "icon-sm": "h-8 w-8 p-0",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return `inline-flex items-center justify-center rounded-full border font-light whitespace-nowrap transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim();
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}

type ButtonLinkProps = LinkProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
  };

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}
