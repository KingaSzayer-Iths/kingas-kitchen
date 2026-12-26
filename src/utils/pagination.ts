export const PAGE_SIZES = [15, 30, 60, 'alla'] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 15;

export function parsePageSize(value?: string | number | null): PageSize {
  return PAGE_SIZES.find((size) => String(size) === String(value)) ?? DEFAULT_PAGE_SIZE;
}

export function parsePage(value?: string | number | null): number {
  const text = String(value);
  const page = Number(text);
  return /^[1-9]\d*$/.test(text) && Number.isSafeInteger(page) ? page : 1;
}

export function paginate<T>(items: readonly T[], requestedPage: number, pageSize: PageSize) {
  const total = items.length;
  const size = pageSize === 'alla' ? Math.max(total, 1) : pageSize;
  const pageCount = Math.ceil(total / size);
  const page = Math.min(parsePage(requestedPage), Math.max(pageCount, 1));
  const offset = (page - 1) * size;
  const last = Math.min(offset + size, total);

  return {
    page,
    pageCount,
    first: total ? offset + 1 : 0,
    last,
    items: items.slice(offset, last),
  };
}

// Behåll första och sista sidan samt ett begränsat antal närliggande sidor.
export function getPageNumbers(page: number, pageCount: number): Array<number | 'gap'> {
  const pages = Array.from(new Set([1, page - 1, page, page + 1, pageCount]))
    .filter((number) => number >= 1 && number <= pageCount)
    .sort((a, b) => a - b);
  return pages.flatMap((number, index): Array<number | 'gap'> => {
    const distance = number - (pages[index - 1] ?? number);
    if (distance === 2) return [number - 1, number];
    if (distance > 2) return ['gap', number];
    return [number];
  });
}
