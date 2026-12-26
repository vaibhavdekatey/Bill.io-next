export interface AddressData {
  line1?: string | null;
  line2?: string | null;
  line3?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  address?: string | null;
  full?: string | null;
}

export type AddressInput = AddressData | string | null | undefined;

export interface BankDetailsData {
  bankName?: string | null;
  accountHolder?: string | null;
  accountNumber?: string | null;
  ifscSwift?: string | null;
  upiId?: string | null;
}

export interface OrganizationData {
  id: string;
  name: string;
  logoUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: AddressInput;
  taxId?: string | null;
  website?: string | null;
  defaultCurrency?: string;
  defaultTaxRate?: string | number;
  defaultPaymentTerms?: string;
  defaultNotes?: string | null;
  defaultTerms?: string | null;
  bankDetails?: BankDetailsData | null;
  invoicePrefix?: string;
  quotationPrefix?: string;
  createdAt: string;
}

export interface OrganizationMembership {
  id: string;
  userId: string;
  organizationId: string;
  role: string;
  title: string | null;
  Organization: OrganizationData;
}

export interface LineItemInput {
  id?: string;
  description: string;
  quantity: number;
  unitPrice?: number;
  taxPercent?: number;
  rate?: number;
  amount?: number;
  total?: number;
}

export interface AuthUser {
  userId: string;
  id: string;
  orgId?: string;
  orgRole?: string;
}

export interface SessionUser {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
  orgId?: string | null;
  orgTitle?: string | null;
  orgRole?: string | null;
  organization?: OrganizationMembership | null;
  onBoardingComplete?: boolean;
}

export type RouteContext<
  TParams extends Record<string, string> = Record<string, string>,
> = {
  params: Promise<TParams>;
};

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: number | string;
  unitPrice: number | string;
  taxPercent?: number | string;
  total: number | string;
}

export interface DocumentOrganizationSummary {
  id?: string;
  name?: string | null;
  logoUrl?: string | null;
  taxId?: string | null;
  bankDetails?: BankDetailsData | null;
}

export interface ProjectSummary {
  id: string;
  name: string;
  status?: string;
  currency?: string;
}

export type InvoiceStatusType = "DRAFT" | "SENT" | "PAID" | "CANCELLED" | "OVERDUE";
export type QuotationStatusType =
  | "DRAFT"
  | "SENT"
  | "ACCEPTED"
  | "REJECTED"
  | "PAID"
  | "CANCELLED"
  | "OVERDUE";

export interface InvoiceDetail {
  id: string;
  number: string;
  shareToken?: string | null;
  status: InvoiceStatusType;
  currency: string;
  issueDate: string;
  dueDate: string | null;
  subtotal: number | string;
  taxTotal: number | string;
  discount: number | string;
  discountRemark?: string | null;
  total: number | string;
  issuerName: string;
  issuerCompany: string;
  issuerAddress: AddressInput;
  issuerEmail?: string | null;
  issuerPhone?: string | null;
  issuerWebsite?: string | null;
  issuerBankDetails?: BankDetailsData | null;
  Organization?: DocumentOrganizationSummary | null;
  Project?: ProjectSummary | null;
  clientId?: string | null;
  clientName: string;
  clientCompany: string | null;
  clientAddress: AddressInput;
  clientEmail?: string | null;
  clientPhone?: string | null;
  notes?: string | null;
  terms?: string | null;
  InvoiceItem: DocumentLineItem[];
}

export interface QuotationDetail {
  id: string;
  number: string;
  shareToken?: string | null;
  status: QuotationStatusType;
  currency: string;
  createdAt: string;
  validUntil: string | null;
  subtotal: number | string;
  taxTotal: number | string;
  discount: number | string;
  discountRemark?: string | null;
  total: number | string;
  issuerName: string;
  issuerCompany: string;
  issuerAddress: AddressInput;
  issuerEmail?: string | null;
  issuerPhone?: string | null;
  issuerWebsite?: string | null;
  issuerBankDetails?: BankDetailsData | null;
  Organization?: DocumentOrganizationSummary | null;
  Project?: ProjectSummary[] | null;
  clientId?: string | null;
  clientName: string;
  clientCompany: string | null;
  clientAddress: AddressInput;
  clientEmail?: string | null;
  clientPhone?: string | null;
  notes?: string | null;
  terms?: string | null;
  QuotationItem: DocumentLineItem[];
}

export type SearchCategory =
  | "invoice"
  | "quotation"
  | "client"
  | "project"
  | "team"
  | "page";

export type SearchFilterTab = "all" | SearchCategory;

export interface SearchFieldGroups {
  primary: string[];
  secondary: string[];
  meta: string[];
  lineItems?: string[];
  notes?: string[];
}

export interface SearchIndexItem {
  id: string;
  category: SearchCategory;
  title: string;
  subtitle: string;
  href: string;
  status?: string;
  amountLabel?: string;
  date?: string;
  badge?: string;
  searchFields: SearchFieldGroups;
}

export interface SearchApiResponse {
  items: SearchIndexItem[];
  generatedAt: string;
}
