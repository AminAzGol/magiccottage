export type PageQuery = { page: number; pageSize: number };

/** Builds an `OR` of `contains` filters over `fields`, or nothing when the search text is blank. */
export function searchWhere<F extends string>(fields: readonly F[], q: string | undefined) {
  const needle = q?.trim();
  if (!needle) return {};
  return { OR: fields.map((field) => ({ [field]: { contains: needle } }) as Record<F, { contains: string }>) };
}

export async function paginate<T>(
  query: PageQuery,
  fetch: (page: { skip: number; take: number }) => Promise<T[]>,
  count: () => Promise<number>,
) {
  const [items, total] = await Promise.all([
    fetch({ skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    count(),
  ]);
  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
