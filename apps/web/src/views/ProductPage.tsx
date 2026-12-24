"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { ProductPoster } from "../components/ProductPoster";
import { ProductTile } from "../components/ProductTile";
import { QtyStepper } from "../components/QtyStepper";
import { Price, discountPercent } from "../components/Price";
import { CheckIcon, CraftIcon, ExpandIcon } from "../components/Icons";
import { ShopImage } from "../components/ShopImage";
import { PromoBadge } from "../components/PromoBadge";
import { MediaLightbox, VideoPoster } from "../components/MediaGallery";
import { listingMedia, type MediaItem } from "../lib/media";
import { CRAFTING_MAX_QTY, cartLineKey, isCraftingLine, useCart, useCartReady } from "../lib/cart";
import { useCraftingDays } from "../lib/crafting";
import { JsonLd } from "../components/JsonLd";
import { breadcrumbJsonLd } from "../lib/seo";
import type { ProductCard } from "../lib/types";

function initialOptionValues(product: ProductCard) {
  const initial: Record<string, string> = {};
  for (const option of product.options) {
    const first = option.values[0];
    if (first) initial[option.id] = first.id;
  }
  return initial;
}

function optionStateKey(product: ProductCard) {
  return `${product.id}\n${product.options
    .map((option) => `${option.id}:${option.values.map((value) => value.id).join(",")}`)
    .join("|")}`;
}

function pieceMedia(piece: ProductCard["pieces"][number]): MediaItem | null {
  if (piece.media) return { ...piece.media, alt: piece.media.alt || piece.name };
  if (!piece.imageUrl) return null;
  return { id: piece.id, url: piece.imageUrl, alt: piece.name, kind: "IMAGE" };
}

/** Looping clip of the cottage cat at the potter's wheel; stays on its poster frame for reduced-motion users. */
function CraftingClip() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (reduce.matches) video.pause();
      else void video.play().catch(() => {});
    };
    sync();
    reduce.addEventListener("change", sync);
    return () => reduce.removeEventListener("change", sync);
  }, []);

  return (
    <video
      ref={ref}
      className="crafting-note-clip"
      src="/crafting-cat.mp4"
      poster="/crafting-cat.jpg"
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
    />
  );
}

function ProductPurchaseActions({
  size = "md",
  soldOut,
  crafting,
  showAdded,
  uniqueInCart,
  buyDisabled,
  addLabel,
  stepper,
  onAdd,
}: {
  size?: "sm" | "md";
  soldOut: boolean;
  crafting: boolean;
  showAdded: boolean;
  uniqueInCart: boolean;
  buyDisabled: boolean;
  addLabel: ReactNode;
  stepper: { value: number; max: number; label: string; onChange: (next: number) => void } | null;
  onAdd: () => void;
}) {
  if (stepper) {
    return (
      <QtyStepper
        value={stepper.value}
        onChange={stepper.onChange}
        min={0}
        max={stepper.max}
        label={stepper.label}
        size={size}
        tone="seal"
      />
    );
  }

  return (
    <button
      type="button"
      className={`wax-seal${soldOut ? " is-sold-out" : ""}${crafting ? " wax-seal--craft" : ""}${showAdded ? " is-added" : ""}`}
      disabled={buyDisabled && !uniqueInCart}
      aria-pressed={uniqueInCart}
      onClick={onAdd}
    >
      {addLabel}
    </button>
  );
}

export function ProductPage({ product, related }: { product: ProductCard; related: ProductCard[] }) {
  const add = useCart((s) => s.add);
  const setCartQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const items = useCart((s) => s.items);
  const cartReady = useCartReady();
  const optionKey = optionStateKey(product);
  const [optionKeySeen, setOptionKeySeen] = useState(optionKey);
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const [pickedValues, setPickedValues] = useState(() => initialOptionValues(product));
  const [pickedPieces, setPickedPieces] = useState<string[]>([]);
  const [pieceView, setPieceView] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const craftingDays = useCraftingDays();

  if (optionKey !== optionKeySeen) {
    setOptionKeySeen(optionKey);
    setPickedValues(initialOptionValues(product));
    setActiveImage(0);
    setAdded(false);
    setPickedPieces([]);
    setPieceView(null);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const matchedSku = useMemo(() => {
    if (product.kind !== "STANDARD") return product.skus[0] ?? null;
    if (!product.options.length) return product.skus.find((sku) => sku.isDefault) ?? product.skus[0] ?? null;
    const selected = product.options.map((option) => pickedValues[option.id]).filter(Boolean);
    return (
      product.skus.find(
        (sku) =>
          sku.optionValueIds.length === selected.length &&
          selected.every((id) => sku.optionValueIds.includes(id)),
      ) ?? null
    );
  }, [product, pickedValues]);

  const availableStock =
    product.kind === "STANDARD" ? (matchedSku?.stock ?? 0) : product.kind === "UNIQUE" ? (product.uniqueAvailable ? 1 : 0) : product.pieces.filter((p) => p.isAvailable).length;
  const soldOut =
    product.kind === "VARIANT"
      ? product.pieces.every((piece) => !piece.isAvailable)
      : availableStock < 1;
  // Sold-out items can still be ordered: the shop crafts them after payment, as a separate, slower order.
  const craftable =
    product.kind !== "VARIANT" && soldOut && (product.kind === "UNIQUE" || Boolean(matchedSku));
  const pickedCrafting = product.pieces.filter((piece) => pickedPieces.includes(piece.id) && !piece.isAvailable);
  const showCraftingNote = craftable || (product.kind === "VARIANT" && (soldOut || pickedCrafting.length > 0));
  const variantQty = product.kind === "VARIANT" ? pickedPieces.length : 1;
  const priceTimes = Math.max(1, variantQty);
  const shownPrice = product.priceToman * priceTimes;
  const shownCompareAt = product.compareAtToman != null ? product.compareAtToman * priceTimes : null;
  const off = discountPercent(product.priceToman, product.compareAtToman);

  function flashAdded() {
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  const uniqueCartLine =
    cartReady && product.kind === "UNIQUE"
      ? items.find(
          (line) => line.kind === "UNIQUE" && line.productId === product.id && isCraftingLine(line) === craftable,
        )
      : undefined;
  const uniqueInCart = Boolean(uniqueCartLine);
  const standardCartLine =
    cartReady && product.kind === "STANDARD" && matchedSku
      ? items.find(
          (line) => line.kind === "STANDARD" && line.skuId === matchedSku.id && isCraftingLine(line) === craftable,
        )
      : undefined;
  const standardCartQty = standardCartLine?.kind === "STANDARD" ? standardCartLine.quantity : 0;

  function handleAdd() {
    if (product.kind === "UNIQUE") {
      if (uniqueCartLine) {
        remove(cartLineKey(uniqueCartLine));
        return;
      }
      add({ kind: "UNIQUE", productId: product.id, crafting: craftable || undefined });
      return;
    }
    if (product.kind === "STANDARD") {
      if (!matchedSku) return;
      if (craftable) {
        add({ kind: "STANDARD", productId: product.id, skuId: matchedSku.id, quantity: 1, crafting: true });
        return;
      }
      if (matchedSku.stock < 1) return;
      add({ kind: "STANDARD", productId: product.id, skuId: matchedSku.id, quantity: 1 });
      return;
    }
    const chosen = product.pieces.filter((piece) => pickedPieces.includes(piece.id));
    for (const piece of chosen) {
      add({ kind: "VARIANT", productId: product.id, pieceId: piece.id, crafting: !piece.isAvailable || undefined });
    }
    if (chosen.length) {
      setPickedPieces([]);
      flashAdded();
    }
  }

  const gallery = listingMedia(product);
  const skuCoverUrl = matchedSku?.imageUrl ?? null;
  const skuCover =
    skuCoverUrl
      ? gallery.find((item) => item.url === skuCoverUrl) ?? {
          id: matchedSku!.id,
          url: skuCoverUrl,
          alt: matchedSku?.label ?? product.name,
          kind: "IMAGE" as const,
        }
      : null;
  const displayMedia = skuCover && !gallery.some((item) => item.url === skuCover.url) ? [skuCover, ...gallery] : gallery;
  const pieceGallery = useMemo(
    () =>
      product.pieces.flatMap((piece) => {
        const item = pieceMedia(piece);
        return item ? [{ ...item, id: piece.id }] : [];
      }),
    [product.pieces],
  );

  useEffect(() => {
    if (!skuCoverUrl) return;
    const index = displayMedia.findIndex((item) => item.url === skuCoverUrl);
    if (index >= 0) setActiveImage(index);
  }, [matchedSku?.id, skuCoverUrl]);

  const canAdd =
    product.kind === "VARIANT"
      ? pickedPieces.length > 0
      : craftable || (!soldOut && (product.kind !== "STANDARD" || Boolean(matchedSku && matchedSku.stock >= 1)));

  const buyDisabled = !canAdd;
  const showAdded = uniqueInCart || (product.kind === "VARIANT" && added);
  const sealSoldOut = !canAdd && soldOut && product.kind !== "VARIANT";
  const craftsSelection =
    craftable || (pickedPieces.length > 0 && pickedCrafting.length === pickedPieces.length);
  const addLabel = sealSoldOut ? (
    "ناموجود"
  ) : showAdded ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : product.kind === "VARIANT" ? (
    pickedPieces.length > 0 && pickedCrafting.length === pickedPieces.length ? (
      <>
        <CraftIcon />
        برام بساز
      </>
    ) : (
      "افزودن گونه‌های انتخاب‌شده"
    )
  ) : craftable ? (
    <>
      <CraftIcon />
      برام بساز
    </>
  ) : (
    "افزودن به سبد"
  );
  const purchaseStepper =
    product.kind === "STANDARD" && (craftable || !soldOut) && standardCartLine && matchedSku
      ? {
          value: standardCartQty,
          max: craftable ? CRAFTING_MAX_QTY : Math.max(1, availableStock),
          label: craftable ? `تعداد سفارش ساخت ${product.name}` : `تعداد ${product.name}`,
          onChange: (next: number) => setCartQty(cartLineKey(standardCartLine), next),
        }
      : null;
  const craftingNote = showCraftingNote ? (
    <div className="crafting-note crafting-note--media" role="note">
      <CraftingClip />
      <div className="crafting-note-body">
        <strong className="crafting-note-title">سفارش ساخت</strong>
        <p>
          {product.kind === "VARIANT"
            ? "گونه‌های فروخته‌شده را می‌توانیم برایتان بسازیم."
            : "این قلم الان در قفسه نیست، اما می‌توانیم آن را برایتان بسازیم."}{" "}
          ساخت حدود <strong className="crafting-days">{formatNumberFa(craftingDays)}</strong> روز طول می‌کشد و پس از آن ارسال می‌شود.
        </p>
        <p className="crafting-note-sub">اگر کالای ساختنی در سبد باشد، همهٔ سفارش با هم و پس از ساخت ارسال می‌شود.</p>
      </div>
    </div>
  ) : null;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "خانه", path: "/" },
          { name: "فروشگاه", path: "/shop" },
          ...(product.primaryShelf || product.shelf
            ? [{ name: (product.primaryShelf ?? product.shelf)!.name, path: `/shop/${(product.primaryShelf ?? product.shelf)!.slug}` }]
            : []),
          ...(product.subcategory && (product.primaryShelf || product.subcategory.parentSlug)
            ? [
                {
                  name: product.subcategory.name,
                  path: `/shop/${product.subcategory.parentSlug ?? product.primaryShelf?.slug}/${product.subcategory.slug}`,
                },
              ]
            : []),
          { name: product.name, path: `/product/${product.slug}` },
        ])}
      />
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link href="/shop">فروشگاه</Link>
        {product.primaryShelf || product.shelf ? (
          <>
            <span aria-hidden="true">›</span>
            <Link href={encodeSitePath(`/shop/${(product.primaryShelf ?? product.shelf)!.slug}`)}>
              {(product.primaryShelf ?? product.shelf)!.name}
            </Link>
          </>
        ) : null}
        {product.subcategory ? (
          <>
            <span aria-hidden="true">›</span>
            <Link
              href={encodeSitePath(
                `/shop/${product.subcategory.parentSlug ?? product.primaryShelf?.slug ?? product.shelf?.slug}/${product.subcategory.slug}`,
              )}
            >
              {product.subcategory.name}
            </Link>
          </>
        ) : null}
        <span aria-hidden="true">›</span>
        <span aria-current="page">{product.name}</span>
      </nav>
      {product.collection ? (
        <p className="shop-intro">
          بخشی از ست هماهنگ{" "}
          <Link href={encodeSitePath(`/collection/${product.collection.slug}`)}>{product.collection.name}</Link>
        </p>
      ) : null}
      {product.themes?.some((theme) => theme.isIndexable) ? (
        <ul className="chip-row">
          {product.themes
            .filter((theme) => theme.isIndexable)
            .map((theme) => (
              <li key={theme.id}>
                <Link href={encodeSitePath(`/theme/${theme.slug}`)} className="chip chip--link">
                  {theme.name}
                </Link>
              </li>
            ))}
        </ul>
      ) : null}

      <div className="product-layout">
        <div className="product-art">
          <ProductPoster
            product={product}
            imageIndex={activeImage}
            onImageIndex={setActiveImage}
            media={displayMedia}
          />
        </div>

        <aside className="purchase-panel panel" aria-label="خرید کالا">
          {product.promotion ? <PromoBadge promo={product.promotion} /> : null}
          <div className="purchase-price">
            <Price toman={shownPrice} compareAt={shownCompareAt} size="lg" />
            {off > 0 ? <span className="save-badge">{formatNumberFa(off)}٪ تخفیف</span> : null}
          </div>

          <p className={`stock-line${soldOut ? " is-out" : ""}`}>
            {product.kind === "UNIQUE"
              ? soldOut
                ? "این قلم یکتا فروخته شده"
                : "فقط یک عدد از این قلم در قفسه است"
              : product.kind === "VARIANT"
                ? soldOut
                  ? "هیچ گونه‌ای در قفسه نیست"
                  : `${formatNumberFa(availableStock)} گونه در قفسه است`
                : soldOut
                  ? "این قلم فعلاً در قفسه نیست"
                  : availableStock <= 3
                    ? `تنها ${formatNumberFa(availableStock)} عدد در قفسه مانده`
                    : `${formatNumberFa(availableStock)} عدد در قفسه موجود است`}
          </p>

          {product.kind === "STANDARD" && product.options.length > 0 ? (
            <div className="option-picks">
              {product.options.map((option) => (
                <fieldset key={option.id} className="option-row">
                  <legend>{option.name}</legend>
                  <div className="chip-row">
                    {option.values.map((value) => (
                      <button
                        key={value.id}
                        type="button"
                        className={`chip${pickedValues[option.id] === value.id ? " is-on" : ""}`}
                        onClick={() => setPickedValues((prev) => ({ ...prev, [option.id]: value.id }))}
                      >
                        {value.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          ) : null}

          {product.kind === "VARIANT" ? (
            <ul className="piece-list">
              {product.pieces.map((piece) => {
                const media = pieceMedia(piece);
                const picked = pickedPieces.includes(piece.id);
                const viewIndex = pieceGallery.findIndex((item) => item.id === piece.id);
                return (
                  <li
                    key={piece.id}
                    className={`piece-row${picked ? " is-on" : ""}${!piece.isAvailable ? " is-out" : ""}`}
                  >
                    {media ? (
                      <button
                        type="button"
                        className="piece-media"
                        aria-label={`نمایش تصویر ${piece.name}`}
                        onClick={() => setPieceView(viewIndex >= 0 ? viewIndex : 0)}
                      >
                        {media.kind === "VIDEO" ? (
                          <VideoPoster item={media} />
                        ) : (
                          <>
                            <ShopImage src={media.url} alt="" sizes="64px" />
                            <span className="piece-media-hint" aria-hidden="true">
                              <ExpandIcon />
                            </span>
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="piece-media is-empty" aria-hidden="true">
                        ✦
                      </span>
                    )}
                    <button
                      type="button"
                      className="piece-pick"
                      aria-pressed={picked}
                      onClick={() =>
                        setPickedPieces((prev) =>
                          prev.includes(piece.id) ? prev.filter((id) => id !== piece.id) : [...prev, piece.id],
                        )
                      }
                    >
                      <span className="piece-copy">
                        <strong>{piece.name}</strong>
                        <small>{piece.isAvailable ? "موجود" : "فروخته‌شده · سفارش ساخت"}</small>
                      </span>
                      <span className={`piece-check${picked ? " is-on" : ""}`} aria-hidden="true">
                        {picked ? <CheckIcon /> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {craftingNote}

          <div className="buy-row">
            <ProductPurchaseActions
              soldOut={sealSoldOut}
              crafting={craftsSelection}
              showAdded={showAdded}
              uniqueInCart={uniqueInCart}
              buyDisabled={buyDisabled}
              addLabel={addLabel}
              stepper={purchaseStepper}
              onAdd={handleAdd}
            />
          </div>

          <section className="lore">
            <h2>روایت این قلم</h2>
            <p>{product.description}</p>
          </section>

          {product.tags.length > 0 ? (
            <ul className="tag-row">
              {product.tags.map((label) => (
                <li key={label.id}>
                  <Link href={encodeSitePath(`/shop?tag=${label.slug}`)} className="chip chip--link">
                    {label.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-title">
          <div className="section-head">
            <h2 className="section-title" id="related-title">
              {product.primaryShelf || product.shelf ? "از همین نوع محصول" : "کالاهای دیگر"}
            </h2>
            {product.primaryShelf || product.shelf ? (
              <Link href={encodeSitePath(`/shop/${(product.primaryShelf ?? product.shelf)!.slug}`)} className="section-link">
                همهٔ {(product.primaryShelf ?? product.shelf)!.name}
              </Link>
            ) : (
              <Link href="/shop" className="section-link">
                فروشگاه
              </Link>
            )}
          </div>
          <div className="tile-grid">
            {related.map((rel) => (
              <ProductTile key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="buy-bar">
        <Price toman={shownPrice} compareAt={shownCompareAt} size="sm" />
        <ProductPurchaseActions
          size="sm"
          soldOut={sealSoldOut}
          crafting={craftsSelection}
          showAdded={showAdded}
          uniqueInCart={uniqueInCart}
          buyDisabled={buyDisabled}
          addLabel={addLabel}
          stepper={purchaseStepper}
          onAdd={handleAdd}
        />
      </div>
      {pieceView !== null && pieceGallery[pieceView] ? (
        <MediaLightbox
          items={pieceGallery}
          index={pieceView}
          alt={product.name}
          onClose={() => setPieceView(null)}
          onIndex={setPieceView}
        />
      ) : null}
    </>
  );
}
