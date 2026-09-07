"use client";

import { useEffect } from "react";
import { posthogApiHost, posthogProjectToken, posthogUiHost } from "@/lib/posthog";

export function PostHogRecorder() {
  const token = posthogProjectToken();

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
