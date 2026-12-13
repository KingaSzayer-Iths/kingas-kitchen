export function getRecipeSharePath(slug: string) {
  return `/recept/${encodeURIComponent(slug)}`;
}

export async function copyShareUrl(url: string, browser: Pick<Navigator, 'clipboard'>) {
  try {
    if (!browser.clipboard) return false;
    await browser.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

export async function sharePublicUrl(data: ShareData, browser: Pick<Navigator, 'share'>) {
  try {
    await browser.share(data);
    return 'shared';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
