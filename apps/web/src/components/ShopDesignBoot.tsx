"use client";

import { useEffect } from "react";

const DESIGNS = new Set(["1", "2", "3", "4", "5", "6", "7"]);

export function ShopDesignBoot() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("design") ?? "";
    const stored = sessionStorage.getItem("shopDesign") ?? "";
    const design = DESIGNS.has(fromQuery) ? fromQuery : DESIGNS.has(stored) ? stored : "7";
    document.documentElement.dataset.shopDesign = design;
    sessionStorage.setItem("shopDesign", design);
  }, []);
  return null;
}
