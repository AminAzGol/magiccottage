"use client";

import { useEffect } from "react";
import { useCustomerSession } from "@/lib/customer";
import {
  onPosthogLoaded,
  posthogApiHost,
  posthogProjectToken,
  posthogUiHost,
} from "@/lib/posthog";
import { usePosthogIdentifyPhone } from "@/lib/use-posthog-identify";

export function PostHogRecorder() {
  const token = posthogProjectToken();
  const session = useCustomerSession();
  usePosthogIdentifyPhone(session.profile?.phone, {
    id: session.profile?.id,
    name: session.profile?.fullName,
  });

  useEffect(() => {
    if (!token) return;
    let stopped = false;

    void import("posthog-js").then(({ default: posthog }) => {
      if (stopped) return;
      const apiHost = posthogApiHost();
      posthog.init(token, {
        api_host: apiHost,
        ui_host: posthogUiHost(apiHost),
        defaults: "2026-05-30",
        person_profiles: "identified_only",
        persistence: "localStorage",
        session_recording: { maskAllInputs: true },
        loaded: () => {
          onPosthogLoaded();
        },
      });
      posthog.startSessionRecording();
    });

    return () => {
      stopped = true;
      void import("posthog-js").then(({ default: posthog }) => {
        posthog.stopSessionRecording();
      });
    };
  }, [token]);

  return null;
}
