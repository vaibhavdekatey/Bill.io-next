"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import api from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import { getErrorMessage } from "@/lib/utils/errors";
import PillLink from "@/components/PillLink";
import SearchTriggerButton from "@/components/SearchTriggerButton";
import { Button } from "@/components/Button";
import type { AddressData, AddressInput, OrganizationData } from "@/types";

interface ProfileUser {
  id: string;
  email: string;
  name: string | null;
  phoneNumber: string | null;
  orgId?: string | null;
}

type AddressFields = {
  line1: string;
  line2: string;
  line3: string;
  city: string;
  state: string;
  pincode: string;
};

const EMPTY_ADDRESS: AddressFields = {
  line1: "",
  line2: "",
  line3: "",
  city: "",
  state: "",
  pincode: "",
};

function getInitials(name?: string | null, email?: string | null): string {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (email && email.trim()) {
    return email[0].toUpperCase();
  }
  return "U";
}

function parseAddressFields(raw: AddressInput): AddressFields {
  if (!raw) return { ...EMPTY_ADDRESS };

  let obj: AddressInput = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw) as AddressInput;
    } catch {
      return { ...EMPTY_ADDRESS, line1: raw };
    }
  }

  if (typeof obj === "object" && obj !== null) {
    const a = obj as AddressData;
    return {
      line1: a.line1 || a.address || a.full || "",
      line2: a.line2 || "",
      line3: a.line3 || "",
      city: a.city || "",
      state: a.state || "",
      pincode: a.pincode || "",
    };
  }

  return { ...EMPTY_ADDRESS, line1: String(raw) };
}

function formatAddressLines(raw: AddressInput): string[] {
  if (!raw) return [];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as AddressInput;
      if (parsed && typeof parsed === "object") {
        return formatAddressLines(parsed);
      }
    } catch {
      return raw.trim() ? [raw.trim()] : [];
    }
    return raw.trim() ? [raw.trim()] : [];
  }

  if (typeof raw === "object") {
    const a = raw as AddressData;
    if (a.full?.trim()) return [a.full.trim()];
    if (a.address?.trim()) return [a.address.trim()];

    const lines = [a.line1, a.line2, a.line3]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));

    const cityState = [a.city, a.state]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part))
      .join(", ");
    const pincode = a.pincode?.trim();
    const locationLine = [cityState, pincode].filter(Boolean).join(" - ");

    if (locationLine) lines.push(locationLine);
    return lines;
  }

  return [];
}

function normalizeWebsiteUrl(url?: string | null): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatRoleLabel(role?: string | null): string {
  if (!role) return "Member";
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

const inputCls =
  "bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-md px-4 py-3 text-sm transition-colors placeholder:text-neutral-600";

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      {children}
    </div>
  );
}

function DetailItem({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 min-w-0 ${className}`}>
      <span className="text-[11px] uppercase tracking-widest text-neutral-500">
        {label}
      </span>
      <div className="text-sm font-light text-neutral-100 break-words">
        {children}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, organization, logout, update } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [orgOverride, setOrgOverride] = useState<OrganizationData | null>(null);
  const [userOverride, setUserOverride] = useState<ProfileUser | null>(null);

  const currentOrg = orgOverride ?? organization?.Organization ?? null;
  const currentUser = userOverride ?? user ?? null;

  // Fetch latest organization details on mount to keep address/logo fresh
  useEffect(() => {
    let active = true;
    api
      .get("/organization")
      .then((res) => {
        if (active && res.data?.data) {
          setOrgOverride(res.data.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isManager = ["OWNER", "ADMIN"].includes(
    organization?.role?.toUpperCase() || "",
  );

  // Logo upload / removal states
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [confirmRemoveLogo, setConfirmRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [copiedTaxId, setCopiedTaxId] = useState(false);

  // Edit profile modal
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", phoneNumber: "" });
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Edit org modal
  const [orgOpen, setOrgOpen] = useState(false);
  const [orgForm, setOrgForm] = useState({
    name: "",
    email: "",
    phone: "",
    website: "",
    taxId: "",
    address: { ...EMPTY_ADDRESS },
  });
  const [orgSubmitting, setOrgSubmitting] = useState(false);
  const [orgError, setOrgError] = useState("");

  const addressLines = formatAddressLines(currentOrg?.address);
  const websiteHref = normalizeWebsiteUrl(currentOrg?.website);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingLogo(true);
      setLogoError("");
      setConfirmRemoveLogo(false);
      const formData = new FormData();
      formData.append("logo", file);
      const res = await api.post("/organization/logo", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (res.data?.data?.logoUrl && currentOrg) {
        setOrgOverride({ ...currentOrg, logoUrl: res.data.data.logoUrl });
      }
      await update({ trigger: "update" });
    } catch (err: unknown) {
      setLogoError(getErrorMessage(err, "Failed to upload logo."));
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleLogoRemove = async () => {
    try {
      setRemovingLogo(true);
      setLogoError("");
      await api.delete("/organization/logo");
      if (currentOrg) {
        setOrgOverride({ ...currentOrg, logoUrl: null });
      }
      setConfirmRemoveLogo(false);
      await update({ trigger: "update" });
    } catch (err: unknown) {
      setLogoError(getErrorMessage(err, "Failed to remove logo."));
    } finally {
      setRemovingLogo(false);
    }
  };

  const handleCopyTaxId = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTaxId(true);
      setTimeout(() => setCopiedTaxId(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const openProfileModal = () => {
    setProfileForm({
      name: currentUser?.name || "",
      phoneNumber: currentUser?.phoneNumber || "",
    });
    setProfileError("");
    setProfileOpen(true);
  };

  const openOrgModal = () => {
    setOrgForm({
      name: currentOrg?.name || "",
      email: currentOrg?.email || "",
      phone: currentOrg?.phone || "",
      website: currentOrg?.website || "",
      taxId: currentOrg?.taxId || "",
      address: parseAddressFields(currentOrg?.address),
    });
    setOrgError("");
    setOrgOpen(true);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      setProfileError("Name is required.");
      return;
    }
    try {
      setProfileSubmitting(true);
      setProfileError("");
      const res = await api.patch("/user", {
        name: profileForm.name.trim(),
        phoneNumber: profileForm.phoneNumber.trim() || null,
      });
      if (res.data?.data) {
        setUserOverride(res.data.data);
      }
      await update({ trigger: "update" });
      setProfileOpen(false);
    } catch (err: unknown) {
      setProfileError(getErrorMessage(err, "Failed to update profile."));
    } finally {
      setProfileSubmitting(false);
    }
  };

  const handleOrgSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgForm.name.trim()) {
      setOrgError("Organization name is required.");
      return;
    }
    try {
      setOrgSubmitting(true);
      setOrgError("");
      const res = await api.patch("/organization", {
        name: orgForm.name.trim(),
        email: orgForm.email.trim() || null,
        phone: orgForm.phone.trim() || null,
        website: orgForm.website.trim() || null,
        taxId: orgForm.taxId.trim() || null,
        address: orgForm.address,
      });
      if (res.data?.data) {
        setOrgOverride(res.data.data);
      }
      await update({ trigger: "update" });
      setOrgOpen(false);
    } catch (err: unknown) {
      setOrgError(getErrorMessage(err, "Failed to update organization."));
    } finally {
      setOrgSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <main className="w-full py-8 px-4 md:px-12">
      <div className="flex flex-col w-full gap-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col">
            <h1 className="text-4xl font-light -tracking-[4%] text-white">
              Profile
            </h1>
            <p className="text-neutral-400 text-base mt-1">
              {currentOrg?.name
                ? `${currentOrg.name} · Account & organization details`
                : "Your account & organization details"}
            </p>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <SearchTriggerButton />
            <PillLink
              href="/settings"
              hrefTitle="Settings"
              varient="main"
              arrow={true}
            />
            <Button variant="danger" onClick={handleLogout}>
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </Button>
          </div>
        </div>

        {/* Identity Hero Banner */}
        <div className="bg-neutral-950 border border-neutral-800/60 rounded-md p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-neutral-900 border border-neutral-800/60 flex items-center justify-center text-xl md:text-2xl font-light tracking-wider text-neutral-200 shrink-0">
              {getInitials(currentUser?.name, currentUser?.email)}
            </div>
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl md:text-3xl font-light -tracking-[0.03em] text-white truncate">
                  {currentUser?.name || "—"}
                </h2>
                {organization?.role && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-normal bg-neutral-900 border border-neutral-800/60 text-neutral-300">
                    {formatRoleLabel(organization.role)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-400 font-light">
                {currentUser?.email && (
                  <span className="truncate">{currentUser.email}</span>
                )}
                {organization?.title && (
                  <>
                    <span className="text-neutral-700">·</span>
                    <span className="text-neutral-300">
                      {organization.title}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            onClick={openProfileModal}
            className="shrink-0 w-fit"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Profile
          </Button>
        </div>

        {/* Asymmetric 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 cols: Personal Account */}
          <div className="lg:col-span-5 bg-neutral-950 border border-neutral-800/60 rounded-md p-6 flex flex-col gap-6">
            <div>
              <h3 className="text-xl font-light tracking-tight text-white">
                Account Details
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Personal contact info &amp; workspace role
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-y-5 gap-x-6">
              <DetailItem label="Full Name">
                {currentUser?.name || <span className="text-neutral-600">—</span>}
              </DetailItem>

              <DetailItem label="Email Address">
                {currentUser?.email ? (
                  <a
                    href={`mailto:${currentUser.email}`}
                    className="hover:text-white text-neutral-200 transition-colors"
                  >
                    {currentUser.email}
                  </a>
                ) : (
                  <span className="text-neutral-600">—</span>
                )}
              </DetailItem>

              <DetailItem label="Phone Number">
                {currentUser?.phoneNumber ? (
                  <a
                    href={`tel:${currentUser.phoneNumber}`}
                    className="hover:text-white text-neutral-200 transition-colors"
                  >
                    {currentUser.phoneNumber}
                  </a>
                ) : (
                  <span className="text-neutral-600">—</span>
                )}
              </DetailItem>

              <div className="grid grid-cols-2 gap-6 sm:col-span-2 lg:col-span-1">
                <DetailItem label="Role">
                  {organization?.role ? (
                    formatRoleLabel(organization.role)
                  ) : (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>
                <DetailItem label="Title">
                  {organization?.title || (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>
              </div>
            </div>
          </div>

          {/* Right 7 cols: Organization Workspace */}
          {currentOrg ? (
            <div className="lg:col-span-7 bg-neutral-950 border border-neutral-800/60 rounded-md p-6 flex flex-col gap-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-light tracking-tight text-white">
                    Organization
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Business details displayed on invoices &amp; quotations
                  </p>
                </div>

                {isManager && (
                  <Button
                    variant="secondary"
                    onClick={openOrgModal}
                    className="shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Organization
                  </Button>
                )}
              </div>

              {/* Logo & Brand Strip */}
              <div className="p-4 rounded-md bg-neutral-900/30 border border-neutral-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`relative group shrink-0 ${
                      isManager && !uploadingLogo && !removingLogo
                        ? "cursor-pointer"
                        : "cursor-default"
                    }`}
                    onClick={() => {
                      if (isManager && !uploadingLogo && !removingLogo) {
                        fileInputRef.current?.click();
                      }
                    }}
                  >
                    {currentOrg.logoUrl ? (
                      <img
                        src={currentOrg.logoUrl}
                        alt={currentOrg.name}
                        className="w-14 h-14 rounded-md bg-neutral-900 border border-neutral-800/60 object-contain p-1"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-md bg-neutral-900 border border-neutral-800/60 flex items-center justify-center text-base font-light text-neutral-300">
                        {getInitials(currentOrg.name)}
                      </div>
                    )}

                    {isManager && (uploadingLogo || removingLogo) && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-md">
                        <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      </div>
                    )}

                    {isManager && !uploadingLogo && !removingLogo && (
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-md">
                        <Camera className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col min-w-0">
                    <span className="text-base font-normal text-white truncate">
                      {currentOrg.name}
                    </span>
                    <span className="text-xs text-neutral-500">
                      PNG, JPEG or WebP · max 2 MB
                    </span>
                  </div>
                </div>

                {isManager && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingLogo || removingLogo}
                    >
                      {uploadingLogo
                        ? "Uploading…"
                        : currentOrg.logoUrl
                          ? "Change logo"
                          : "Upload logo"}
                    </Button>

                    {currentOrg.logoUrl && !confirmRemoveLogo && (
                      <Button
                        variant="danger"
                        size="icon-sm"
                        onClick={() => setConfirmRemoveLogo(true)}
                        disabled={uploadingLogo || removingLogo}
                        aria-label="Remove logo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}

                    {currentOrg.logoUrl && confirmRemoveLogo && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="dangerSolid"
                          size="sm"
                          onClick={handleLogoRemove}
                          disabled={removingLogo}
                        >
                          {removingLogo ? "Removing…" : "Confirm"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmRemoveLogo(false)}
                          disabled={removingLogo}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo || removingLogo}
                />
              </div>

              {logoError && (
                <div className="bg-red-500/50 text-red-100 text-xs px-4 py-2.5 rounded-md flex items-center justify-between gap-3">
                  <span>{logoError}</span>
                  <button
                    type="button"
                    onClick={() => setLogoError("")}
                    className="text-red-100/80 hover:text-white cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Organization Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8">
                <DetailItem label="Business Email">
                  {currentOrg.email ? (
                    <a
                      href={`mailto:${currentOrg.email}`}
                      className="hover:text-white text-neutral-200 transition-colors"
                    >
                      {currentOrg.email}
                    </a>
                  ) : (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>

                <DetailItem label="Business Phone">
                  {currentOrg.phone ? (
                    <a
                      href={`tel:${currentOrg.phone}`}
                      className="hover:text-white text-neutral-200 transition-colors"
                    >
                      {currentOrg.phone}
                    </a>
                  ) : (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>

                <DetailItem label="Website">
                  {websiteHref ? (
                    <a
                      href={websiteHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-neutral-200 hover:text-white transition-colors"
                    >
                      <span className="truncate">{currentOrg.website}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 text-neutral-500" />
                    </a>
                  ) : (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>

                <DetailItem label="Tax ID / GSTIN">
                  {currentOrg.taxId ? (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-neutral-200">
                        {currentOrg.taxId}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyTaxId(currentOrg.taxId || "")}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800/60 text-[11px] text-neutral-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {copiedTaxId ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>

                <DetailItem label="Billing Address" className="sm:col-span-2">
                  {addressLines.length > 0 ? (
                    <div className="flex flex-col leading-relaxed text-neutral-200">
                      {addressLines.map((line, idx) => (
                        <span key={idx}>{line}</span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-neutral-600">—</span>
                  )}
                </DetailItem>
              </div>

              <div className="pt-4 border-t border-neutral-800/60 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
                <span>
                  Need to configure currency, tax defaults, or bank details?
                </span>
                <Link
                  href="/settings"
                  className="group inline-flex items-center gap-1 text-neutral-200 hover:text-white transition-colors"
                >
                  Open Billing Settings
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-7 bg-neutral-950 border border-neutral-800/60 rounded-md p-6 flex flex-col gap-4 animate-pulse">
              <div className="h-6 w-36 bg-neutral-800 rounded-md" />
              <div className="h-20 bg-neutral-900/60 rounded-md" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-12 bg-neutral-900/40 rounded-md" />
                <div className="h-12 bg-neutral-900/40 rounded-md" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {profileOpen && (
        <div className="motion-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="motion-modal-in bg-neutral-950 border border-neutral-800/60 rounded-md w-full max-w-md p-6 md:p-8 flex flex-col gap-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-light text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                aria-label="Close edit profile dialog"
                className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {profileError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-md">
                {profileError}
              </div>
            )}

            <form
              onSubmit={handleProfileSubmit}
              className="flex flex-col gap-4"
            >
              <FormField label="Full Name" required>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  placeholder="e.g. Vaibhav Dekatey"
                  className={inputCls}
                  required
                />
              </FormField>

              <FormField label="Phone Number">
                <input
                  type="tel"
                  value={profileForm.phoneNumber}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      phoneNumber: e.target.value,
                    })
                  }
                  placeholder="e.g. +91 98765 43210"
                  className={inputCls}
                />
              </FormField>

              <div className="flex justify-end gap-3 pt-4 border-t border-neutral-800/60">
                <Button
                  variant="secondary"
                  onClick={() => setProfileOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={profileSubmitting}
                >
                  {profileSubmitting ? "Saving…" : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Organization Modal */}
      {orgOpen && (
        <div className="motion-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="motion-modal-in bg-neutral-950 border border-neutral-800/60 rounded-md w-full max-w-lg p-6 md:p-8 flex flex-col gap-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-light text-white">
                Edit Organization
              </h3>
              <button
                type="button"
                onClick={() => setOrgOpen(false)}
                aria-label="Close edit organization dialog"
                className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {orgError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-md">
                {orgError}
              </div>
            )}

            <form onSubmit={handleOrgSubmit} className="flex flex-col gap-4">
              <FormField label="Organization Name" required>
                <input
                  type="text"
                  value={orgForm.name}
                  onChange={(e) =>
                    setOrgForm({ ...orgForm, name: e.target.value })
                  }
                  placeholder="e.g. Acme Labs"
                  className={inputCls}
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Email">
                  <input
                    type="email"
                    value={orgForm.email}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, email: e.target.value })
                    }
                    placeholder="e.g. hello@acme.com"
                    className={inputCls}
                  />
                </FormField>
                <FormField label="Phone">
                  <input
                    type="tel"
                    value={orgForm.phone}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, phone: e.target.value })
                    }
                    placeholder="e.g. +91 98765 43210"
                    className={inputCls}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Website">
                  <input
                    type="url"
                    value={orgForm.website}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, website: e.target.value })
                    }
                    placeholder="e.g. https://acme.com"
                    className={inputCls}
                  />
                </FormField>
                <FormField label="Tax ID / GSTIN">
                  <input
                    type="text"
                    value={orgForm.taxId}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, taxId: e.target.value })
                    }
                    placeholder="e.g. 27ABCDE1234F1Z5"
                    className={inputCls}
                  />
                </FormField>
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Billing Address
                </label>
                <input
                  type="text"
                  value={orgForm.address.line1}
                  onChange={(e) =>
                    setOrgForm({
                      ...orgForm,
                      address: { ...orgForm.address, line1: e.target.value },
                    })
                  }
                  placeholder="Address Line 1 (Street, House No.)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={orgForm.address.line2}
                  onChange={(e) =>
                    setOrgForm({
                      ...orgForm,
                      address: { ...orgForm.address, line2: e.target.value },
                    })
                  }
                  placeholder="Address Line 2 (Apartment, Suite, Unit)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={orgForm.address.line3}
                  onChange={(e) =>
                    setOrgForm({
                      ...orgForm,
                      address: { ...orgForm.address, line3: e.target.value },
                    })
                  }
                  placeholder="Address Line 3 (Landmark, Area)"
                  className={inputCls}
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={orgForm.address.city}
                    onChange={(e) =>
                      setOrgForm({
                        ...orgForm,
                        address: { ...orgForm.address, city: e.target.value },
                      })
                    }
                    placeholder="City"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={orgForm.address.state}
                    onChange={(e) =>
                      setOrgForm({
                        ...orgForm,
                        address: { ...orgForm.address, state: e.target.value },
                      })
                    }
                    placeholder="State"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={orgForm.address.pincode}
                    onChange={(e) =>
                      setOrgForm({
                        ...orgForm,
                        address: { ...orgForm.address, pincode: e.target.value },
                      })
                    }
                    placeholder="Pincode"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-neutral-800/60">
                <Button
                  variant="secondary"
                  onClick={() => setOrgOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={orgSubmitting}
                >
                  {orgSubmitting ? "Saving…" : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
