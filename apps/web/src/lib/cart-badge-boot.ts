export type BootCart = { count: number; label: string };

/** Same count the header badge shows: standard lines use quantity, other lines count as one. */
export function readStoredCartCount(): BootCart {
  if (typeof window === "undefined") return { count: 0, label: "" };
  try {
    const raw = localStorage.getItem("cottage-cart-v2");
    if (!raw) return { count: 0, label: "" };
    const parsed = JSON.parse(raw) as { state?: { items?: unknown }; items?: unknown };
    const items = Array.isArray(parsed?.state?.items)
      ? parsed.state.items
      : Array.isArray(parsed?.items)
        ? parsed.items
        : null;
    if (!items?.length) return { count: 0, label: "" };
    let count = 0;
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const line = item as { kind?: string; quantity?: number };
      if (line.kind === "STANDARD") count += Math.max(0, Number(line.quantity) || 0);
      else count += 1;
    }
    if (!count) return { count: 0, label: "" };
    return { count, label: new Intl.NumberFormat("fa-IR").format(count) };
  } catch {
    return { count: 0, label: "" };
  }
}

/**
 * Runs before the header is parsed so a saved basket count can reserve its badge
 * on first paint. React takes over the real badge after cart hydration.
 */
export const CART_BADGE_BOOT = `(function(){try{var raw=localStorage.getItem("cottage-cart-v2");if(!raw)return;var parsed=JSON.parse(raw);var items=parsed&&parsed.state&&parsed.state.items;if(!Array.isArray(items)&&parsed&&Array.isArray(parsed.items))items=parsed.items;if(!Array.isArray(items)||!items.length)return;var count=0;for(var i=0;i<items.length;i++){var item=items[i];if(!item||typeof item!=="object")continue;if(item.kind==="STANDARD")count+=Math.max(0,Number(item.quantity)||0);else count+=1;}if(!count)return;var label=new Intl.NumberFormat("fa-IR").format(count);var root=document.documentElement;root.dataset.cartCount=String(count);root.style.setProperty("--cart-badge",JSON.stringify(label));}catch(e){}})();`;
