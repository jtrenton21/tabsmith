import { describe, expect, it } from "vitest";
import { assertPublicHttpUrl, isDisallowedIpAddress } from "@/lib/public-url";
import { normalizeHttpUrl } from "@/lib/url";

describe("normalizeHttpUrl", () => {
  it("normalizes plain http and https URLs", () => {
    expect(normalizeHttpUrl(" https://example.com/docs ")).toBe("https://example.com/docs");
    expect(normalizeHttpUrl("http://example.com")).toBe("http://example.com/");
  });

  it("rejects non-http URLs and credentialed URLs", () => {
    expect(normalizeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeHttpUrl("https://user:pass@example.com")).toBeNull();
  });
});

describe("assertPublicHttpUrl", () => {
  it("accepts URLs that resolve to public addresses", async () => {
    await expect(assertPublicHttpUrl("https://example.com", async () => ["93.184.216.34"]))
      .resolves.toMatchObject({ href: "https://example.com/" });
  });

  it("rejects localhost and private network destinations", async () => {
    await expect(assertPublicHttpUrl("http://localhost:3000")).rejects.toThrow(/Private and local network/);
    await expect(assertPublicHttpUrl("https://example.com", async () => ["10.0.0.7"]))
      .rejects.toThrow(/Private and local network/);
  });

  it("rejects metadata endpoints and ipv4-mapped loopback addresses", async () => {
    await expect(assertPublicHttpUrl("http://metadata.google.internal/latest", async () => ["169.254.169.254"]))
      .rejects.toThrow(/Private and local network/);
    expect(isDisallowedIpAddress("::ffff:127.0.0.1")).toBe(true);
  });

  it("rejects unique-local and link-local ipv6 addresses", async () => {
    expect(isDisallowedIpAddress("fc00::1")).toBe(true);
    expect(isDisallowedIpAddress("fe80::1")).toBe(true);
    expect(isDisallowedIpAddress("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
  });
});