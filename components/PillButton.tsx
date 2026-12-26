import React from "react";
import { buttonClasses } from "./Button";

type PillProps = {
  onClickFunction: React.MouseEventHandler<HTMLButtonElement>;
  title: React.ReactNode;
  arrow: boolean;
  disabled: boolean;
  varient?: string;
  className?: string;
  type?: "button" | "submit" | "reset";
};

const PillButton = ({
  onClickFunction,
  title,
  disabled,
  arrow = true,
  varient = "main",
  className = "",
  type = "button",
}: PillProps) => {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={disabled ? undefined : onClickFunction}
      className={buttonClasses({
        variant: varient === "main" ? "secondary" : "primary",
        size: "md",
        className,
      })}
    >
      {title}
      {arrow && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1.2em"
          height="1.2em"
          viewBox="0 0 24 24"
          className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5"
        >
          <path d="M0 0h24v24H0z" fill="none" />
          <path
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M19 12H5m14 0l-4 4m4-4l-4-4"
          />
        </svg>
      )}
    </button>
  );
};

export default PillButton;
