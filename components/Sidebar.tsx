"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import DashboardLogo from "../assets/icons/dashboard.svg";
import InvoiceLogo from "../assets/icons/invoice.svg";
import PersonLogo from "../assets/icons/person.svg";
import FolderLogo from "../assets/icons/folder.svg";
import TimeLogo from "../assets/icons/time.svg";
import TeamLogo from "../assets/icons/team.svg";
import CogLogo from "../assets/icons/cog.svg";

const getInitials = (name?: string | null, email?: string | null) => {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (email && email.trim()) {
    return email[0].toUpperCase();
  }
  return "U";
};

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

type WorkspaceNav = {
  workspace: NavItem[];
  other: NavItem[];
};

const workspaceNav: WorkspaceNav = {
  workspace: [
    { label: "Dashboard", href: "/dashboard", icon: DashboardLogo },
    { label: "Invoices", href: "/invoices", icon: InvoiceLogo },
    { label: "Quotations", href: "/quotations", icon: InvoiceLogo },
    { label: "Clients", href: "/clients", icon: PersonLogo },
  ],
  other: [
    { label: "Projects", href: "/projects", icon: FolderLogo },
    { label: "Timeline", href: "/timeline", icon: TimeLogo },
    { label: "Team", href: "/team", icon: TeamLogo },
    { label: "Settings", href: "/settings", icon: CogLogo },
  ],
};

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { logout, user, organization } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onClose();
    await logout();
    router.push("/login");
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const profileActive = isActive("/profile");

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="motion-backdrop-in fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:sticky lg:top-0 lg:left-0 lg:translate-x-0 w-[300px] shrink-0 flex flex-col py-4 px-6 h-screen border-r border-neutral-800/60 bg-neutral-950 justify-between overflow-y-auto ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col justify-start">
          <div className="flex items-center justify-between pb-6 pt-2">
            <Link
              href="/dashboard"
              onClick={onClose}
              className="w-18 h-fit block transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.97]"
              aria-label="Go to Dashboard"
            >
              <img
                className="w-full h-full"
                src="/bill.io_ico.svg"
                alt="Bill.io"
              />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-900 active:scale-[0.92] active:duration-75 touch-manipulation transition-[color,background-color,transform] duration-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="border-b border-neutral-800/60" />

          <nav
            className="w-full flex flex-col mt-7 gap-5"
            aria-label="Main navigation"
          >
            {Object.entries(workspaceNav).map(([heading, items]) => (
              <div className="flex flex-col gap-0.5" key={heading}>
                <h3 className="uppercase text-xs tracking-widest text-neutral-500 font-normal mb-1.5">
                  {heading}
                </h3>

                {items.map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;

                  return (
                    <Link
                      href={item.href}
                      key={item.href}
                      onClick={onClose}
                      className={`group flex flex-row items-center justify-start font-light gap-3 p-2 rounded-md cursor-pointer select-none touch-manipulation transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] active:duration-75 ${
                        active
                          ? "bg-white text-black shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
                          : "text-neutral-200 hover:text-white hover:bg-neutral-800/80"
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="pt-3.5 border-t border-neutral-800/60 mt-6">
          <div className="flex items-stretch gap-1.5">
            <Link
              href="/profile"
              onClick={onClose}
              className={`group flex-1 min-w-0 flex items-center gap-2.5 p-2 rounded-md border select-none touch-manipulation transition-[color,background-color,border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] active:duration-75 cursor-pointer ${
                profileActive
                  ? "border-neutral-600 bg-neutral-900/70"
                  : "border-neutral-800/60 bg-neutral-900/30 hover:bg-neutral-900/70 hover:border-neutral-600"
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-neutral-900 border border-neutral-800/60 group-hover:bg-white group-hover:text-black group-hover:border-white text-neutral-300 flex items-center justify-center text-[11px] font-normal tracking-wider shrink-0 transition-colors duration-200">
                {getInitials(user?.name, user?.email)}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-sm font-light text-neutral-200 group-hover:text-white transition-colors truncate leading-tight">
                  {user?.name || "Account"}
                </span>
                <span className="text-xs font-light text-neutral-500 group-hover:text-neutral-400 transition-colors truncate mt-0.5 leading-tight">
                  {organization?.title ||
                    organization?.Organization?.name ||
                    user?.email ||
                    "View profile"}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="group w-10 flex items-center justify-center text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-md border border-neutral-800/60 bg-neutral-900/30 hover:border-red-500/30 active:scale-[0.93] active:duration-75 touch-manipulation transition-[color,background-color,border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
