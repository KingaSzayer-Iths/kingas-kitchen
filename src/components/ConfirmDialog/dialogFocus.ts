export function restoreDialogFocus(
  dialog: HTMLDialogElement,
  previousFocus: HTMLElement | null,
  focusAfterClose: Element | null,
  fallback: () => void
) {
  const document = dialog.ownerDocument;
  const active = document.activeElement;
  // En ny dialog eller ett senare fokusval får företräde.
  if (dialog.open || document.querySelector('dialog:modal') ||
      (active && active !== document.body && active !== focusAfterClose && active !== previousFocus)) return;

  if (previousFocus?.isConnected && previousFocus !== document.body &&
      previousFocus.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false) {
    previousFocus.focus();
    if (document.activeElement === previousFocus) return;
  }
  fallback();
}
