// Shared by the server (app/layout.tsx) and the browser (lib/preferences.ts).
export const THEME_KEY = "zimare_theme";

// Runs before the page is first drawn, so a dark page never flashes light.
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');document.documentElement.classList.toggle('dark',t==='"dark"'||(t==='"auto"'&&matchMedia('(prefers-color-scheme: dark)').matches))}catch(e){}`;
