import type { RecipeFetchStatus } from '../../utils/recipeFetchStatus';

export function getNextOptionIndex(key: string, activeIndex: number, optionCount: number) {
  if (optionCount < 1) return undefined;
  if (key === 'ArrowDown') return (activeIndex + 1) % optionCount;
  if (key === 'ArrowUp') return activeIndex > 0 ? activeIndex - 1 : optionCount - 1;
  return undefined;
}

export function getSearchMessage(fetchStatus: RecipeFetchStatus) {
  switch (fetchStatus) {
    case 'loading': return 'Hämtar recept…';
    case 'refreshing': return 'Uppdaterar recept…';
    case 'error':
    case 'stale': return 'Kunde inte hämta aktuella recept för sökningen.';
    case 'ready': return 'Inga recept matchade sökningen.';
  }
}

export function getOptionScrollTop(scrollTop: number, listHeight: number, optionTop: number, optionHeight: number) {
  if (optionTop < scrollTop || optionHeight > listHeight) return optionTop;
  return Math.max(scrollTop, optionTop + optionHeight - listHeight);
}
