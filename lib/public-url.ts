import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { normalizeHttpUrl } from "./url";

const BLOCKED_HOSTNAMES = ["localhost", "metadata", "metadata.google.internal"];

type ResolveAddresses = (hostname: string) => Promise<string[]>;

export async function assertPublicHttpUrl(
  value: string,
  resolveAddresses: ResolveAddresses = resolveHostnameAddresses,
): Promise<URL> {
  const normalized = normalizeHttpUrl(value);
  if (!normalized) {
    throw new Error("Only public http(s) URLs are supported.");
  }

  const url = new URL(normalized);
  const hostname = normalizeHostname(url.hostname);
  if (isBlockedHostname(hostname)) {
    throw new Error("Private and local network URLs are not allowed.");
  }

  const addresses = await resolveAddresses(hostname);
  if (addresses.length === 0 || addresses.some(isDisallowedIpAddress)) {
    throw new Error("Private and local network URLs are not allowed.");
  }

  return url;
}

async function resolveHostnameAddresses(hostname: string): Promise<string[]> {
  if (isIP(hostname)) return [hostname];
  const records = await lookup(hostname, { all: true, verbatim: true });
  return [...new Set(records.map((record) => record.address))];
}

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/\.+$/, "");
}

function isBlockedHostname(hostname: string): boolean {
  return (
    BLOCKED_HOSTNAMES.includes(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa")
  );
}

export function isDisallowedIpAddress(address: string): boolean {
  const mappedIpv4 = getMappedIpv4(address);
  if (mappedIpv4) return isDisallowedIpAddress(mappedIpv4);

  const version = isIP(address);
  if (version === 4) return isDisallowedIpv4(address);
  if (version === 6) return isDisallowedIpv6(address);
  return true;
}

function getMappedIpv4(address: string): string | null {
  const normalized = address.toLowerCase();
  return normalized.startsWith("::ffff:") ? normalized.slice(7) : null;
}

function isDisallowedIpv4(address: string): boolean {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return true;
  }

  const [a, b, c, d] = octets;
  const value = ipv4ToNumber(octets);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224 ||
    value === 0xffffffff ||
    d === 0xff && value === 0xffffffff
  );
}

function ipv4ToNumber(octets: number[]): number {
  return octets.reduce((acc, octet) => acc * 256 + octet, 0);
}

function isDisallowedIpv6(address: string): boolean {
  const value = ipv6ToBigInt(address);
  if (value === null) return true;

  return (
    value === 0n ||
    value === 1n ||
    inCidrRange(value, 0xfc000000000000000000000000000000n, 7) ||
    inCidrRange(value, 0xfe800000000000000000000000000000n, 10) ||
    inCidrRange(value, 0xff000000000000000000000000000000n, 8)
  );
}

function inCidrRange(value: bigint, base: bigint, prefixLength: number): boolean {
  const shift = 128n - BigInt(prefixLength);
  return value >> shift === base >> shift;
}

function ipv6ToBigInt(input: string): bigint | null {
  const zoneIndex = input.indexOf("%");
  const address = (zoneIndex === -1 ? input : input.slice(0, zoneIndex)).toLowerCase();
  const ipv4Index = address.lastIndexOf(":");
  let expanded = address;

  if (address.includes(".")) {
    if (ipv4Index === -1) return null;
    const ipv4 = address.slice(ipv4Index + 1);
    const octets = ipv4.split(".").map(Number);
    if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
      return null;
    }
    const tailA = ((octets[0] << 8) | octets[1]).toString(16);
    const tailB = ((octets[2] << 8) | octets[3]).toString(16);
    expanded = `${address.slice(0, ipv4Index)}:${tailA}:${tailB}`;
  }

  const [head, tail = ""] = expanded.split("::");
  if (expanded.split("::").length > 2) return null;
  const headParts = head ? head.split(":").filter(Boolean) : [];
  const tailParts = tail ? tail.split(":").filter(Boolean) : [];
  const missing = 8 - (headParts.length + tailParts.length);
  if ((expanded.includes("::") && missing < 1) || (!expanded.includes("::") && missing !== 0)) return null;
  const parts = expanded.includes("::")
    ? [...headParts, ...Array(missing).fill("0"), ...tailParts]
    : [...headParts, ...tailParts];
  if (parts.length !== 8) return null;

  try {
    return parts.reduce((acc, part) => {
      if (!/^[0-9a-f]{1,4}$/.test(part)) throw new Error("invalid ipv6");
      return (acc << 16n) + BigInt(parseInt(part, 16));
    }, 0n);
  } catch {
    return null;
  }
}