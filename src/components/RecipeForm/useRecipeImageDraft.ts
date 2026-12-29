import { useLayoutEffect, useRef, useState } from 'react';
import { optimizeRecipeImage, type OptimizedRecipeImage } from '../../utils/recipeImageOptimization';

type LocalImage = OptimizedRecipeImage & { previewUrl: string };

export function useRecipeImageDraft() {
  const [image, setImage] = useState<LocalImage | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const currentImage = useRef<LocalImage | null>(null);
  const currentRequest = useRef<AbortController | null>(null);

  // Behåll föregående bild tills det senaste bildvalet har bearbetats framgångsrikt.
  async function choose(file: File) {
    currentRequest.current?.abort();
    const request = new AbortController();
    currentRequest.current = request;
    setProcessing(true);
    setError('');
    try {
      const optimized = await optimizeRecipeImage(file, request.signal);
      if (request.signal.aborted || currentRequest.current !== request) return false;
      const next = { ...optimized, previewUrl: URL.createObjectURL(optimized.blob) };
      if (currentImage.current) URL.revokeObjectURL(currentImage.current.previewUrl);
      currentImage.current = next;
      setImage(next);
      return true;
    } catch (failure) {
      if (request.signal.aborted || currentRequest.current !== request) return false;
      // Exponera enbart egna svenska valideringsmeddelanden, inte webbläsarens interna fel.
      setError(failure instanceof Error && failure.name === 'Error' &&
        /^(Bild|Originalbilden|Animerade bilder|Webbläsaren)/.test(failure.message)
        ? failure.message : 'Bilden kunde inte bearbetas. Välj en annan bild.');
      return false;
    } finally {
      if (currentRequest.current === request) {
        currentRequest.current = null;
        setProcessing(false);
      }
    }
  }

  function clear() {
    currentRequest.current?.abort();
    currentRequest.current = null;
    if (currentImage.current) URL.revokeObjectURL(currentImage.current.previewUrl);
    currentImage.current = null;
    setImage(null);
    setProcessing(false);
    setError('');
  }

  useLayoutEffect(() => () => {
    currentRequest.current?.abort();
    currentRequest.current = null;
    if (currentImage.current) URL.revokeObjectURL(currentImage.current.previewUrl);
    currentImage.current = null;
  }, []);

  return { image, processing, error, choose, clear, isProcessing: () => Boolean(currentRequest.current), getImage: () => currentImage.current };
}
