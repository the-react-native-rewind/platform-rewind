"use client";

import { useEffect } from "react";
import { listsInToken, referrerAllowed, takeFragmentParam } from "@/game/link";
import { updateGame } from "@/game/store";

/** /confirmed/ok#access=…: keeps the chat's access token for the game, then cleans the address bar.
 *  A token arriving from another site (non-empty, cross-origin referrer) is dropped. */
export function StoreAccess() {
  useEffect(() => {
    const access = takeFragmentParam(window.location, window.history, "access");
    if (!access || !referrerAllowed(document.referrer, window.location.origin)) return;
    updateGame((state) => ({
      ...state,
      access,
      lists: Array.from(new Set([...state.lists, ...listsInToken(access)])),
      source: state.source ?? "site",
      signedUp: true,
    }));
  }, []);
  return null;
}
