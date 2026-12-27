"use client";

import { useSyncExternalStore } from "react";

// Which books the songs come from is for the admin only (Samuel, Dec 26 2026). Signing in on the admin page
// keeps the password on this device (components/admin/admin-api.ts); while it is there the app shows the books.
// This only hides them from view: it is not a security check.
const KEY = "zimare_admin_pw";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function useIsAdmin(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => Boolean(localStorage.getItem(KEY)),
    () => false,
  );
}
