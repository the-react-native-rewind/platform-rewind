import { describe, expect, it, vi } from "vitest";
import { listsInToken, takeFragmentParam } from "@/game/link";

function fakeUrl(hash: string, search = "") {
  const replaceState = vi.fn();
  return { location: { hash, pathname: "/", search }, history: { replaceState }, replaceState };
}

describe("the #rw= client flow", () => {
  it("reads the token from the fragment and strips it from the address bar", () => {
    const { location, history, replaceState } = fakeUrl("#rw=abc.def");
    expect(takeFragmentParam(location, history, "rw")).toBe("abc.def");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/");
  });

  it("keeps other fragment params", () => {
    const { location, history, replaceState } = fakeUrl("#rw=abc.def&x=1");
    takeFragmentParam(location, history, "rw");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/#x=1");
  });

  it("ignores a ?rw= query and an unsigned ?subscribed=1", () => {
    const { location, history, replaceState } = fakeUrl("", "?rw=abc.def&subscribed=1");
    expect(takeFragmentParam(location, history, "rw")).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("reads #access= on the confirmed page", () => {
    const { location, history } = fakeUrl("#access=tok.sig");
    expect(takeFragmentParam(location, history, "access")).toBe("tok.sig");
  });

  it("decodes the lists in a token for display", () => {
    const body = Buffer.from(JSON.stringify({ k: "access", l: ["agentic"] })).toString("base64url");
    expect(listsInToken(`${body}.sig`)).toEqual(["agentic"]);
    expect(listsInToken("junk")).toEqual([]);
  });
});
