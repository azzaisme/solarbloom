/** Vite's build flags (the project doesn't load vite/client types). */
interface ImportMeta {
  /** Vite's eager glob imports (asset URLs and ground metadata). */
  glob(pattern: string | string[], options: { query: '?url' | '?raw'; import: 'default'; eager: true }): Record<string, unknown>;
  readonly env: { readonly DEV: boolean; readonly PROD: boolean; readonly MODE: string; readonly VITE_MAINLAND_QUERY?: string; readonly VITE_RELEASE?: string };
}
