import { describe, expect, it, vi } from "vitest";
import { listsInToken, referrerAllowed, takeFragmentParam } from "@/game/link";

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

describe("#access= referrer check", () => {
  const origin = "https://platformrewind.com";
  it("accepts an empty referrer (the confirm page sends none)", () => {
    expect(referrerAllowed("", origin)).toBe(true);
  });
  it("accepts a same-origin referrer", () => {
    expect(referrerAllowed("https://platformrewind.com/confirmed/pending", origin)).toBe(true);
  });
  it("rejects another site and look-alike origins", () => {
    expect(referrerAllowed("https://evil.example/", origin)).toBe(false);
    expect(referrerAllowed("https://platformrewind.com.evil.example/", origin)).toBe(false);
    expect(referrerAllowed("http://platformrewind.com/", origin)).toBe(false);
    expect(referrerAllowed("not a url", origin)).toBe(false);
  });
});
