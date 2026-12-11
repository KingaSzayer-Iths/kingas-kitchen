import { getRecipeSources } from '../../services/recipeService';
import type { RecipeSource } from '../../types/recipe';

export type RecipeSourcesState =
  | { status: 'loading' }
  | { status: 'ready'; sources: RecipeSource[] }
  | { status: 'error' };

export function createRecipeSourceLoader(onState: (state: RecipeSourcesState) => void) {
  let current: AbortController | undefined;

  function cancel() {
    current?.abort();
    current = undefined;
  }

  async function load(): Promise<RecipeSource[] | undefined> {
    // Ersätt eventuell äldre hämtning och publicera bara den aktuella förfrågans svar.
    cancel();
    const request = new AbortController();
    current = request;
    onState({ status: 'loading' });

    try {
      const sources = await getRecipeSources(request.signal);
      if (current !== request) return;
      onState({ status: 'ready', sources });
      return sources;
    } catch {
      if (current === request) onState({ status: 'error' });
    } finally {
      if (current === request) current = undefined;
    }
  }

  return { load, cancel };
}
