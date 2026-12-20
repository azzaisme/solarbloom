/** Keep keyboard navigation inside a modal while leaving editable fields and sliders native. */
export function dialogKey(event: KeyboardEvent, dialog: HTMLElement) {
  if (event.defaultPrevented || event.isComposing || dialog.querySelector('#ctlListen:not([hidden])')) return;
  if (event.key === 'Tab') {
    const stops = [...dialog.querySelectorAll<HTMLElement>('button, input, select, textarea, summary, a[href], [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.getClientRects().length);
    const current = stops.indexOf(document.activeElement as HTMLElement);
    const next = event.shiftKey ? current - 1 : current + 1;
    if (next < 0 || next >= stops.length) {
      event.preventDefault();
      stops[event.shiftKey ? stops.length - 1 : 0]?.focus();
    }
    // In play Tab also opens the backpack. Keep that binding out of modal navigation.
    event.stopPropagation();
  } else if (event.repeat && (event.key === 'Enter' || event.key === ' ' && !(event.target instanceof HTMLInputElement))) {
    event.preventDefault();
    event.stopPropagation();
  }
}
