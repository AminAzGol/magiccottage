/** Torob Product API v3 Ed25519 public key (verify-only). */
export const TOROB_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAt6Mu4T0pBORY11W+QeM35UsmLO3vsf+6yKpFDEImFk0=
-----END PUBLIC KEY-----`;

export const TOROB_PAGE_SIZE = 100;

export const TOROB_SORTS = ["date_added_desc", "date_updated_desc", "product_id_desc"] as const;
export type TorobSort = (typeof TOROB_SORTS)[number];

export const TOROB_WEBHOOK_URL = "https://api.torob.com/update/webhook/v1/";

export const DEFAULT_TOROB_SITE_ORIGIN = "https://magiccotage.ir";
