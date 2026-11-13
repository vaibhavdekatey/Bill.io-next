"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import api from "../lib/axios";
import { useSession, signIn, signOut, getSession } from "next-auth/react";
import type { Session } from "next-auth";
import type { UpdateSession } from "next-auth/react";
import type { OrganizationMembership } from "../types";

interface User {
  id: string;
  email: string;
  name: string | null;
  phoneNumber: string | null;
  orgId: string | null;
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null; // Kept for interface compatibility, but unused
  login: (
    email: string,
    password: string,
  ) => Promise<{ onBoardingComplete: boolean }>;
  register: (
    name: string,
    email: string,
    password: string,
    phoneNumber?: string,
  ) => Promise<{ onBoardingComplete: boolean }>;
  googleLogin: (idToken: string) => Promise<{ onBoardingComplete: boolean }>;
  logout: () => Promise<void>;
  loading: boolean;
  onBoardingComplete: boolean;
  setOnboardingComplete: (value: boolean) => void;
  organization: OrganizationMembership | null;
  update: UpdateSession;
}

function toContextUser(sessionUser: Session["user"]): User {
  return {
    id: sessionUser.id,
    email: sessionUser.email ?? "",
    name: sessionUser.name ?? null,
    phoneNumber: sessionUser.phoneNumber ?? null,
    orgId: sessionUser.orgId ?? null,
  };
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const { data: session, status, update } = useSession();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [onBoardingComplete, setOnboardingComplete] = useState(false);
  const [organization, setOrganization] =
    useState<OrganizationMembership | null>(null);

  const applySessionUser = (sessionUser: Session["user"] | undefined) => {
    if (sessionUser) {
      setUser(toContextUser(sessionUser));
      setOrganization(sessionUser.organization ?? null);
      const isOnboarded = Boolean(sessionUser.onBoardingComplete);
      setOnboardingComplete(isOnboarded);
      return isOnboarded;
    }
    setUser(null);
    setOrganization(null);
    setOnboardingComplete(false);
    return false;
  };

  useEffect(() => {
    if (status === "loading") {
      setLoading(true);
    } else {
      applySessionUser(session?.user);
      setLoading(false);
    }
  }, [session, status]);

  const login = async (email: string, password: string) => {
    const res = await signIn("credentials", {
      email: email.trim(),
      password,
      redirect: false,
    });
    if (res?.error) {
      throw { response: { data: { message: "Invalid credentials" } } };
    }
    const currentSession = await getSession();
    const isOnboarded = applySessionUser(currentSession?.user);
    return { onBoardingComplete: isOnboarded };
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    phoneNumber?: string,
  ) => {
    const res = await api.post("/auth/register", {
      name,
      email,
      password,
      phoneNumber,
    });

    if (res.data.error) {
      throw { response: { data: { message: res.data.error } } };
    }

    const signinRes = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    if (signinRes?.error) {
      throw {
        response: { data: { message: "Login failed after registration" } },
      };
    }

    const currentSession = await getSession();
    const isOnboarded = applySessionUser(currentSession?.user);
    return { onBoardingComplete: isOnboarded };
  };

  const logout = async () => {
    await signOut({ redirect: false });
    setUser(null);
    setOnboardingComplete(false);
    setOrganization(null);
  };

  const googleLogin = async (idToken: string) => {
    // With NextAuth, we usually redirect entirely to Google.
    // If they call this function, we will just initiate NextAuth's Google provider.
    await signIn("google", { callbackUrl: "/dashboard" });
    return { onBoardingComplete: false }; // This won't be reached because of redirect
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken: null,
        login,
        logout,
        register,
        loading,
        googleLogin,
        setOnboardingComplete,
        onBoardingComplete,
        organization,
        update,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
};
