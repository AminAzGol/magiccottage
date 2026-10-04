import { useQuery } from "@tanstack/react-query";
import { DEFAULT_CRAFTING_DAYS } from "@magic-cottage/shared";
import { api } from "./api";

/** How many days the shop needs to craft a sold-out item before it can ship. */
export function useCraftingDays() {
  const query = useQuery({
    queryKey: ["settings", "crafting"],
    queryFn: () => api<{ days: number }>("/settings/crafting"),
    staleTime: 5 * 60_000,
  });
  return query.data?.days ?? DEFAULT_CRAFTING_DAYS;
}
