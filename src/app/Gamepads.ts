/** A host page can disable gamepad access for embedded games. Keyboard input must keep working. */
export function readGamepads(): (Gamepad | null)[] {
  try {
    return typeof navigator === 'undefined' ? [] : navigator.getGamepads?.() ?? [];
  } catch (err) {
    if (err instanceof Error && err.name === 'SecurityError') return [];
    throw err;
  }
}
