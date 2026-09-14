"use client";

import { useEffect } from "react";
import { identifyPosthogByPhone } from "./posthog";

export function usePosthogIdentifyPhone(
  phone?: string | null,
  person?: { id?: string; name?: string },
) {
  const id = person?.id;
  const name = person?.name;
  useEffect(() => {
    identifyPosthogByPhone(phone, { id, name });
  }, [phone, id, name]);
}
