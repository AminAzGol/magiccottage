"use client";

import { useEffect } from "react";
import {
  onAdminLatinDigitBeforeInput,
  onAdminLatinDigitKeyDown,
  onAdminLatinDigitPaste,
} from "../../lib/latin-digits-input";

/** Converts Persian/Arabic-Indic digits to ASCII as they are typed or pasted in admin fields. */
export function AdminLatinDigits() {
  useEffect(() => {
    document.addEventListener("keydown", onAdminLatinDigitKeyDown, true);
    document.addEventListener("paste", onAdminLatinDigitPaste, true);
    document.addEventListener("beforeinput", onAdminLatinDigitBeforeInput, true);
    return () => {
      document.removeEventListener("keydown", onAdminLatinDigitKeyDown, true);
      document.removeEventListener("paste", onAdminLatinDigitPaste, true);
      document.removeEventListener("beforeinput", onAdminLatinDigitBeforeInput, true);
    };
  }, []);

  return null;
}
