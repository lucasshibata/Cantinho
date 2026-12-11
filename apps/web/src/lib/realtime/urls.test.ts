import { describe, expect, it } from "vitest";
import {
  buildJoinUrl,
  displayUrl,
  isLocalOrigin,
  resolvePublicUrl,
  resolveRealtimeUrl,
} from "./urls";

const http = { protocol: "http:", hostname: "192.168.0.10", origin: "http://192.168.0.10:3000" };
const https = {
  protocol: "https:",
  hostname: "party.example.com",
  origin: "https://party.example.com",
};

describe("resolveRealtimeUrl", () => {
  it("prefers the env value and trims trailing slashes", () => {
    expect(resolveRealtimeUrl("wss://rt.example.com/", http)).toBe("wss://rt.example.com");
  });
  it("derives ws from the page hostname", () => {
    expect(resolveRealtimeUrl(undefined, http)).toBe("ws://192.168.0.10:2567");
    expect(resolveRealtimeUrl("  ", http)).toBe("ws://192.168.0.10:2567");
  });
  it("uses wss on https pages", () => {
    expect(resolveRealtimeUrl(undefined, https)).toBe("wss://party.example.com:2567");
  });
  it("treats a path as the page's own origin (reverse proxy)", () => {
    const proxied = {
      protocol: "https:",
      hostname: "192.168.0.10",
      origin: "https://192.168.0.10:3443",
    };
    expect(resolveRealtimeUrl("/realtime/", proxied)).toBe("wss://192.168.0.10:3443/realtime");
    expect(resolveRealtimeUrl("/realtime", http)).toBe("ws://192.168.0.10:3000/realtime");
  });
  it("falls back to localhost without a location", () => {
    expect(resolveRealtimeUrl(undefined)).toBe("ws://localhost:2567");
  });
});

describe("public url helpers", () => {
  it("prefers env and falls back to origin", () => {
    expect(resolvePublicUrl("https://x.dev/", "http://localhost:3000")).toBe("https://x.dev");
    expect(resolvePublicUrl("", "http://localhost:3000")).toBe("http://localhost:3000");
  });
  it("detects local origins", () => {
    expect(isLocalOrigin("http://localhost:3000")).toBe(true);
    expect(isLocalOrigin("http://127.0.0.1:3000")).toBe(true);
    expect(isLocalOrigin("http://192.168.0.10:3000")).toBe(false);
    expect(isLocalOrigin("not a url")).toBe(false);
  });
  it("builds join urls", () => {
    expect(buildJoinUrl("http://a.b", "KXQFMA")).toBe("http://a.b/j/KXQFMA");
    expect(displayUrl("https://a.b/")).toBe("a.b/");
  });
});
