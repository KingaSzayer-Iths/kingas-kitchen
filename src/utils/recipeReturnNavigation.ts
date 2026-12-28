import type { Location } from 'react-router-dom';
import { buildRecipeCatalogHref } from './recipeSearchParams';

type ReturnLocation = Pick<Location, 'pathname' | 'search' | 'hash'> & { key?: string };

function isRecipeListPath(pathname: string) {
  return /^\/(recept|favoriter)\/?$/i.test(pathname);
}

function readReturnLocation(value: unknown): ReturnLocation | undefined {
  if (!value || typeof value !== 'object' ||
      !('pathname' in value) || typeof value.pathname !== 'string' || !isRecipeListPath(value.pathname) ||
      !('search' in value) || typeof value.search !== 'string' || (value.search !== '' && !value.search.startsWith('?')) ||
      !('hash' in value) || typeof value.hash !== 'string' || (value.hash !== '' && !value.hash.startsWith('#'))) {
    return undefined;
  }
  return {
    pathname: value.pathname,
    search: value.search,
    hash: value.hash,
    key: 'key' in value && typeof value.key === 'string' && value.key ? value.key : undefined,
  };
}

function href({ pathname, search, hash }: ReturnLocation) {
  return pathname + search + hash;
}

export function createRecipeReturnState(location: ReturnLocation, searchQuery?: string) {
  const previous = readReturnLocation(location);
  if (previous && (/^\/recept\/?$/i.test(previous.pathname) || searchQuery === undefined)) {
    // URL:en innehåller hela recepturvalet; historiknyckeln används för scrollåterställning.
    return { recipeReturn: previous };
  }
  if (searchQuery !== undefined) {
    return { recipeReturn: { pathname: '/recept', search: buildRecipeCatalogHref({ query: searchQuery }).slice('/recept'.length), hash: '' } };
  }
  return undefined;
}

export function getRecipeReturnTarget(state: unknown) {
  const location = state && typeof state === 'object' && 'recipeReturn' in state ? readReturnLocation(state.recipeReturn) : undefined;
  return {
    to: location ? href(location) : '/recept',
    label: location && /^\/favoriter\/?$/i.test(location.pathname) ? 'Tillbaka till favoriter' : 'Tillbaka till receptlistan',
    previous: location?.key ? location : undefined,
  };
}

type BrowserNavigation = {
  currentEntry: { index: number } | null;
  entries: () => readonly { index: number; url: string | null }[];
};

export function canReturnThroughHistory(target: ReturnType<typeof getRecipeReturnTarget>, browser: Window) {
  if (!target.previous) return false;
  // Använd historiken bara när webbläsaren kan bekräfta föregående interna adress.
  try {
    const navigation = (browser as Window & { navigation?: BrowserNavigation }).navigation;
    const index = navigation?.currentEntry?.index;
    if (index === undefined || index < 1) return false;
    const previous = navigation?.entries().find(entry => entry.index === index - 1);
    return previous?.url === new URL(target.to, browser.location.origin).href;
  } catch {
    return false;
  }
}

export function getRecipeReturnScrollLocation(location: Pick<Location, 'pathname' | 'search' | 'hash' | 'state'>) {
  if (!location.state || typeof location.state !== 'object' || !('restoreRecipeList' in location.state)) return undefined;
  const previous = readReturnLocation(location.state.restoreRecipeList);
  return previous?.key && href(previous) === href(location) ? { ...previous, key: previous.key } : undefined;
}
