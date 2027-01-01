// src/context/recipeContextHelpers.ts
// Rena hjälpfunktioner och samordningslogik för RecipeContext.
// Kan testas direkt i enhetstester utan DOM-beroenden.

import { RecipeServiceError } from '../services/recipeService';
import type { Recipe, RecipeWriteData, RecipeWriteInput } from '../types/recipe';

export const MAX_CONFLICT_RESYNC_ATTEMPTS = 2;

export function mergeRecipeForUpdate(
  existing: Recipe,
  changes: Partial<RecipeWriteData>,
): RecipeWriteInput {
  return {
    ...existing,
    ...changes,
    // Utelämna tagglistan när ändringen gäller andra receptfält.
    tagIds: changes.tagIds,
    tips: changes.tips,
    id: existing.id,
    createdAt: existing.createdAt,
  };
}

export function generateRecipeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface FetchCoordinatorState {
  fetchSeq: number;
  mutationEpoch: number;
  hasLoaded: boolean;
}

export function createFetchCoordinatorState(): FetchCoordinatorState {
  return {
    fetchSeq: 0,
    mutationEpoch: 0,
    hasLoaded: false,
  };
}

export function beginFetchAttempt(state: FetchCoordinatorState): {
  fetchId: number;
  startMutationEpoch: number;
} {
  state.fetchSeq += 1;
  return {
    fetchId: state.fetchSeq,
    startMutationEpoch: state.mutationEpoch,
  };
}

export function recordConfirmedMutation(state: FetchCoordinatorState): void {
  state.mutationEpoch += 1;
}

export type FetchResolution = 'apply' | 'ignore_stale' | 'conflict_resync' | 'conflict_limit_reached';

/**
 * Avgör om ett databassvar ska appliceras, ignoreras (äldre anrop)
 * eller utlösa en ny hämtning på grund av samtidig CRUD-operation.
 */
export function resolveFetchCompletion(
  state: FetchCoordinatorState,
  fetchId: number,
  startMutationEpoch: number,
  attempt = 0
): FetchResolution {
  if (fetchId !== state.fetchSeq) {
    return 'ignore_stale';
  }

  if (startMutationEpoch !== state.mutationEpoch) {
    return attempt < MAX_CONFLICT_RESYNC_ATTEMPTS ? 'conflict_resync' : 'conflict_limit_reached';
  }

  return 'apply';
}

/**
 * Infogar receptet eller ersätter första träffen och tar bort övriga träffar.
 */
export function upsertUniqueRecipe(
  list: Recipe[],
  incoming: Recipe,
  mode: 'prepend' | 'replace'
): Recipe[] {
  if (mode === 'replace') {
    let found = false;
    const updated: Recipe[] = [];
    for (const item of list) {
      if (item.id !== incoming.id) {
        updated.push(item);
      } else if (!found) {
        updated.push(incoming);
        found = true;
      }
    }
    return found ? updated : [incoming, ...updated];
  }

  return [incoming, ...list.filter((item) => item.id !== incoming.id)];
}

export function shouldResyncAfterWriteError(error: unknown): boolean {
  return (
    error instanceof RecipeServiceError &&
    (error.code === 'CONFIRMED_INVALID_RESPONSE' || error.code === 'UNCERTAIN_RESULT')
  );
}
