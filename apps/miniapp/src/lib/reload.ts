// The page's reload as its own module, so a test can replace it (jsdom's `location.reload` can't be stubbed).
export function reloadPage(): void {
  window.location.reload();
}
