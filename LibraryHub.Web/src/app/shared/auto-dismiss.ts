export const MESSAGE_LIFETIME_MS = 2000;

/** Hides every inline `.alert` message 2 seconds after it appears, unless the pointer is over it. */
export function autoDismissAlerts(): void {
  const attach = (el: HTMLElement): void => {
    if (el.dataset['autoDismiss']) return;
    el.dataset['autoDismiss'] = '1';

    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => (el.style.display = 'none'), MESSAGE_LIFETIME_MS);
    };

    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', start);
    start();
  };

  const scan = (node: Node): void => {
    if (!(node instanceof HTMLElement)) return;
    if (node.classList.contains('alert')) attach(node);
    node.querySelectorAll<HTMLElement>('.alert').forEach(attach);
  };

  scan(document.body);
  new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(scan))).observe(
    document.body,
    { childList: true, subtree: true },
  );
}
