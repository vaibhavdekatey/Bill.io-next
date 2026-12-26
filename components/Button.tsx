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
    "bg-white text-neutral-950 border-white shadow-[0_1px_0_0_rgba(255,255,255,0.22)_inset,0_1px_2px_rgba(0,0,0,0.4)] hover:bg-neutral-200 hover:border-neutral-200 hover:shadow-[0_4px_14px_rgba(255,255,255,0.12)] active:shadow-none disabled:bg-neutral-800 disabled:border-neutral-800/60 disabled:text-neutral-500 disabled:shadow-none",
  secondary:
    "bg-neutral-950 text-neutral-200 border-neutral-800/60 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] hover:bg-neutral-900 hover:text-white hover:border-neutral-600 hover:shadow-[0_3px_12px_rgba(0,0,0,0.45)] active:shadow-none disabled:opacity-50 disabled:shadow-none",
  ghost:
    "bg-transparent text-neutral-400 border-transparent hover:text-white hover:bg-neutral-900/70 disabled:opacity-50",
  danger:
    "bg-neutral-950 text-red-400 border-red-500/30 hover:bg-red-500/10 hover:border-red-500/50 hover:text-red-300 hover:shadow-[0_3px_12px_rgba(239,68,68,0.14)] active:shadow-none disabled:opacity-50 disabled:shadow-none",
  dangerSolid:
    "bg-red-600 text-white border-red-600 shadow-[0_1px_0_0_rgba(255,255,255,0.14)_inset] hover:bg-red-500 hover:border-red-500 hover:shadow-[0_4px_14px_rgba(220,38,38,0.28)] active:shadow-none disabled:opacity-50 disabled:shadow-none",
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
  return `group inline-flex items-center justify-center rounded-full border font-light whitespace-nowrap select-none touch-manipulation transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-75 disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim();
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
