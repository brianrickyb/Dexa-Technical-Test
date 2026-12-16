/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set to "false" to hide the demo-account shortcuts on the sign-in page. */
  readonly VITE_SHOW_DEMO_ACCOUNTS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
