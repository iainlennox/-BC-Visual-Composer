/** Shown in the footer and the welcome splash. Keep in step with package.json. */
export const VERSION = '1.1';

/** The VS Code extension, built and deployed with the site (see the Azure Static Web Apps workflow). */
export const VSIX_URL = '/downloads/bc-visual-composer.vsix';

/** Everything the app remembers lives under this prefix in localStorage. */
const PREFIX = 'bcvc.';

/** Forget everything (loaded extensions, panel sizes, settings, "seen the welcome") and start again. */
export function resetApp() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  location.replace(location.pathname);
}
