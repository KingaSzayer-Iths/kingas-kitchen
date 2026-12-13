export function getRecipeFetchStatus({ isLoading, isRefreshing, hasLoaded, error }: {
  isLoading: boolean;
  isRefreshing: boolean;
  hasLoaded: boolean;
  error: string | null;
}) {
  if (isLoading || (!hasLoaded && !error)) return 'loading';
  if (isRefreshing) return 'refreshing';
  if (error) return hasLoaded ? 'stale' : 'error';
  return 'ready';
}

export type RecipeFetchStatus = ReturnType<typeof getRecipeFetchStatus>;
