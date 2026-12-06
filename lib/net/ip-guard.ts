import { isIP } from 'node:net';

/**
 * Decides whether a server-side request may connect to an IP address. The
 * recipe importer fetches pages for users, so without this a user could point
 * it at the app's own network (cloud metadata, databases, localhost, a router).
 * Only public, routable addresses pass. Anything that cannot be read as an
 * address is refused: the guard fails closed.
 */

type Ipv4 = [number, number, number, number];

/** `[start, prefix length]` of a blocked IPv4 range. */
const BLOCKED_IPV4: readonly [Ipv4, number][] = [
  [[0, 0, 0, 0], 8], // "this" network, including 0.0.0.0
  [[10, 0, 0, 0], 8], // private
  [[100, 64, 0, 0], 10], // carrier-grade NAT
  [[127, 0, 0, 0], 8], // loopback
  [[169, 254, 0, 0], 16], // link-local, including cloud metadata 169.254.169.254
  [[172, 16, 0, 0], 12], // private
  [[192, 0, 0, 0], 24], // IETF protocol assignments
  [[192, 0, 2, 0], 24], // documentation
  [[192, 88, 99, 0], 24], // 6to4 relay anycast
  [[192, 168, 0, 0], 16], // private
  [[198, 18, 0, 0], 15], // benchmarking
  [[198, 51, 100, 0], 24], // documentation
  [[203, 0, 113, 0], 24], // documentation
  [[224, 0, 0, 0], 4], // multicast
  [[240, 0, 0, 0], 4], // reserved, including 255.255.255.255
];

const parseIpv4 = (address: string): Ipv4 | null => {
  if (isIP(address) !== 4) return null;
  const parts = address.split('.').map(Number);
  return parts.length === 4 && parts.every(p => p >= 0 && p <= 255)
    ? (parts as Ipv4)
    : null;
};

const ipv4ToNumber = ([a, b, c, d]: Ipv4): number =>
  ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;

const isBlockedIpv4 = (octets: Ipv4): boolean => {
  const value = ipv4ToNumber(octets);
  return BLOCKED_IPV4.some(([start, prefix]) => {
    // A shift by 32 wraps around in JavaScript, so /0 would need care; no
    // range here is shorter than /4.
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (value & mask) === (ipv4ToNumber(start) & mask);
  });
};

/** The eight 16-bit groups of an IPv6 address, or `null`. */
const parseIpv6 = (address: string): number[] | null => {
  // A zone id (`fe80::1%eth0`) only makes sense for a local link.
  if (isIP(address) !== 6 || address.includes('%')) return null;

  let text = address;
  // An IPv4 tail (`::ffff:1.2.3.4`) is two groups.
  const lastColon = text.lastIndexOf(':');
  const tail = text.slice(lastColon + 1);
  if (tail.includes('.')) {
    const v4 = parseIpv4(tail);
    if (!v4) return null;
    const high = ((v4[0] << 8) | v4[1]).toString(16);
    const low = ((v4[2] << 8) | v4[3]).toString(16);
    text = `${text.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const halves = text.split('::');
  if (halves.length > 2) return null;
  const split = (part: string) => (part === '' ? [] : part.split(':'));
  const head = split(halves[0]);
  const rest = halves.length === 2 ? split(halves[1]) : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? missing !== 0 : missing < 0) return null;

  const groups = [...head, ...Array<string>(missing).fill('0'), ...rest];
  const numbers = groups.map(group =>
    /^[0-9a-f]{1,4}$/i.test(group) ? parseInt(group, 16) : Number.NaN
  );
  return numbers.length === 8 && numbers.every(Number.isFinite)
    ? numbers
    : null;
};

/** The IPv4 address held in two IPv6 groups. */
const embeddedIpv4 = (high: number, low: number): Ipv4 => [
  high >> 8,
  high & 0xff,
  low >> 8,
  low & 0xff,
];

const isBlockedIpv6 = (g: number[]): boolean => {
  const [g0, g1, g2, g3, , g5, g6, g7] = g;

  // ::/96 covers the unspecified address, the loopback address and the old
  // IPv4-compatible form; none is a real destination.
  if (g.slice(0, 6).every(group => group === 0)) return true;
  // ::ffff:0:0/96, an IPv4 address written as IPv6: judge the IPv4 address.
  if (g.slice(0, 5).every(group => group === 0) && g5 === 0xffff) {
    return isBlockedIpv4(embeddedIpv4(g6, g7));
  }
  // 64:ff9b::/96, NAT64: the IPv4 address it points at must be public.
  if (g0 === 0x64 && g1 === 0xff9b && g.slice(2, 6).every(x => x === 0)) {
    return isBlockedIpv4(embeddedIpv4(g6, g7));
  }
  // 2002::/16, 6to4: the IPv4 address is in bits 16 to 48.
  if (g0 === 0x2002) return isBlockedIpv4(embeddedIpv4(g1, g2));
  // 2001::/32, Teredo tunnels; 2001:db8::/32, documentation.
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0x0db8)) return true;
  // 100::/64, discard-only.
  if (g0 === 0x100 && g1 === 0 && g2 === 0 && g3 === 0) return true;
  // fc00::/7 unique local, fe80::/10 link-local, fec0::/10 site-local
  // (deprecated), ff00::/8 multicast.
  if ((g0 & 0xfe00) === 0xfc00) return true;
  if ((g0 & 0xffc0) === 0xfe80) return true;
  if ((g0 & 0xffc0) === 0xfec0) return true;
  if ((g0 & 0xff00) === 0xff00) return true;
  return false;
};

/**
 * Whether an address must not be connected to: private, loopback, link-local,
 * cloud-metadata, carrier-grade NAT, multicast, reserved or documentation
 * ranges, in IPv4 and IPv6 (including IPv4 addresses hidden in IPv6 forms).
 * An address that cannot be read is blocked.
 */
export const isBlockedAddress = (address: string): boolean => {
  const v4 = parseIpv4(address);
  if (v4) return isBlockedIpv4(v4);
  const v6 = parseIpv6(address);
  return v6 ? isBlockedIpv6(v6) : true;
};
