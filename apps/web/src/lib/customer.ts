"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, clearCustomerToken, getCustomerToken, setCustomerToken } from "./api";
import { identifyPosthogByPhone, resetPosthogIdentity } from "./posthog";
import type { CustomerProfile } from "./types";

export function useCustomerSession() {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    setToken(getCustomerToken());
    setReady(true);
  }, []);

  const profile = useQuery({
    queryKey: ["customer", "me", token],
    queryFn: async () => {
      try {
        return await api<CustomerProfile>("/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          clearCustomerToken();
          setToken(null);
        }
        throw error;
      }
    },
    enabled: ready && Boolean(token),
  });

  function login(nextToken: string, nextProfile?: CustomerProfile) {
    setCustomerToken(nextToken);
    setToken(nextToken);
    if (nextProfile) {
      queryClient.setQueryData(["customer", "me", nextToken], nextProfile);
      identifyPosthogByPhone(nextProfile.phone, { id: nextProfile.id, name: nextProfile.fullName });
    }
    void queryClient.invalidateQueries({ queryKey: ["customer"] });
  }

  function logout() {
    clearCustomerToken();
    setToken(null);
    queryClient.removeQueries({ queryKey: ["customer"] });
    queryClient.removeQueries({ queryKey: ["orders", "mine"] });
    resetPosthogIdentity();
  }

  return {
    ready,
    token,
    loggedIn: Boolean(token) && Boolean(profile.data),
    profile: profile.data ?? null,
    loading: !ready || (Boolean(token) && profile.isLoading),
    login,
    logout,
  };
}
