import type { DefaultSession } from "next-auth";
import type { OrganizationMembership } from "./index";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      phoneNumber?: string | null;
      orgId?: string | null;
      orgTitle?: string | null;
      orgRole?: string | null;
      organization?: OrganizationMembership | null;
      onBoardingComplete?: boolean;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    phoneNumber?: string | null;
    orgId?: string | null;
    orgTitle?: string | null;
    orgRole?: string | null;
    organization?: OrganizationMembership | null;
    onBoardingComplete?: boolean;
  }
}
