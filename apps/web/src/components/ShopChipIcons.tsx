import type { LucideIcon } from "lucide-react";
import {
  Coffee,
  CupSoda,
  Flame,
  Flower2,
  Gem,
  Gift,
  Glasses,
  Ghost,
  Clapperboard,
  Leaf,
  Sparkles,
  Sprout,
  TreePine,
  WandSparkles,
  Crown,
  Soup,
} from "lucide-react";

const TYPE_ICONS: Record<string, LucideIcon> = {
  mugs: Coffee,
  "cups-and-shots": CupSoda,
  "teapots-and-sets": Soup,
  "incense-and-candle-holders": Flame,
  figurines: Crown,
  planters: Sprout,
  jewelry: Gem,
  accessories: Sparkles,
};

const THEME_ICONS: Record<string, LucideIcon> = {
  "harry-potter": WandSparkles,
  "halloween-gothic": Ghost,
  "anime-ghibli": Sparkles,
  "cottagecore-nature": Leaf,
  "movies-games": Clapperboard,
  christmas: TreePine,
  "gift-ideas": Gift,
  "unique-collectibles": Gem,
};

export function ShopChipIcon({ slug, kind }: { slug: string; kind: "type" | "theme" }) {
  const Icon = (kind === "type" ? TYPE_ICONS : THEME_ICONS)[slug] ?? (kind === "type" ? Coffee : Glasses);
  return <Icon className="shop-chip-icon" size={16} strokeWidth={1.8} aria-hidden="true" />;
}
