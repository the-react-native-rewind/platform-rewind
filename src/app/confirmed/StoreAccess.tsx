"use client";

import { useEffect } from "react";
import { listsInToken, takeFragmentParam } from "@/game/link";
import { updateGame } from "@/game/store";

/** /confirmed/ok#access=…: keeps the chat's access token for the game, then cleans the address bar. */
export function StoreAccess() {
  useEffect(() => {
    const access = takeFragmentParam(window.location, window.history, "access");
    if (!access) return;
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
