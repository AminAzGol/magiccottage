export function matchesQuery(q: string, ...fields: Array<string | number | null | undefined>) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((field) => String(field ?? "").toLowerCase().includes(needle));
}
