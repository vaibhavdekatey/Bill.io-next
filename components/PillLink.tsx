import Link from "next/link";
import { buttonClasses } from "./Button";

type PillProps = {
  href: string;
  hrefTitle: string;
  arrow?: boolean;
  plus?: boolean;
  className?: string;
  varient?: string;
};

const PillLink = ({
  href,
  hrefTitle,
  arrow = true,
  plus = false,
  className = "",
  varient = "",
}: PillProps) => {
  return (
    <Link
      href={href}
      className={buttonClasses({
        variant: varient === "main" ? "secondary" : "primary",
        size: "md",
        className,
      })}
    >
      {plus && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="0.95em"
          height="0.95em"
          viewBox="0 0 24 24"
          className="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-90"
        >
          <path d="M0 0h24v24H0z" fill="none" />
          <path
            fill="currentColor"
            d="M19 12.998h-6v6h-2v-6H5v-2h6v-6h2v6h6z"
          />
        </svg>
      )}
      {hrefTitle}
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
    </Link>
  );
};

export default PillLink;
