// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isBlockedAddress } from './ip-guard';

describe('isBlockedAddress: IPv4', () => {
  it.each([
    ['0.0.0.0', 'this network'],
    ['0.255.255.255', 'this network, last address'],
    ['10.0.0.1', 'private 10/8'],
    ['10.255.255.255', 'private 10/8, last address'],
    ['100.64.0.1', 'carrier-grade NAT'],
    ['100.127.255.255', 'carrier-grade NAT, last address'],
    ['127.0.0.1', 'loopback'],
    ['127.255.255.254', 'loopback, last address'],
    ['169.254.0.1', 'link-local'],
    ['169.254.169.254', 'cloud metadata'],
    ['172.16.0.1', 'private 172.16/12'],
    ['172.31.255.255', 'private 172.16/12, last address'],
    ['192.0.0.1', 'IETF assignments'],
    ['192.0.2.7', 'documentation'],
    ['192.88.99.1', '6to4 relay'],
    ['192.168.0.1', 'private 192.168/16'],
    ['192.168.255.255', 'private 192.168/16, last address'],
    ['198.18.0.1', 'benchmarking'],
    ['198.19.255.255', 'benchmarking, last address'],
    ['198.51.100.9', 'documentation'],
    ['203.0.113.9', 'documentation'],
    ['224.0.0.1', 'multicast'],
    ['239.255.255.255', 'multicast, last address'],
    ['240.0.0.1', 'reserved'],
    ['255.255.255.255', 'broadcast'],
  ])('blocks %s (%s)', address => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '93.184.216.34',
    '11.0.0.1',
    '9.255.255.255',
    '100.63.255.255',
    '100.128.0.1',
    '126.255.255.255',
    '128.0.0.1',
    '169.253.255.255',
    '169.255.0.1',
    '172.15.255.255',
    '172.32.0.1',
    '192.0.1.1',
    '192.169.0.1',
    '198.17.255.255',
    '198.20.0.1',
    '223.255.255.255',
  ])('allows the public address %s', address => {
    expect(isBlockedAddress(address)).toBe(false);
  });
});

describe('isBlockedAddress: IPv6', () => {
  it.each([
    ['::', 'unspecified'],
    ['::1', 'loopback'],
    ['0:0:0:0:0:0:0:1', 'loopback, written out'],
    ['::0.0.0.5', 'IPv4-compatible'],
    ['::ffff:127.0.0.1', 'IPv4-mapped loopback'],
    ['::ffff:7f00:1', 'IPv4-mapped loopback, in hex'],
    ['::ffff:10.0.0.1', 'IPv4-mapped private'],
    ['::ffff:169.254.169.254', 'IPv4-mapped cloud metadata'],
    ['64:ff9b::7f00:1', 'NAT64 to loopback'],
    ['64:ff9b::a00:1', 'NAT64 to a private address'],
    ['64:ff9b::10.0.0.1', 'NAT64 to a private address, dotted'],
    ['2002:7f00:1::1', '6to4 to loopback'],
    ['2002:a9fe:a9fe::1', '6to4 to cloud metadata'],
    ['64:ff9b:1::a9fe:a9fe', 'local-use NAT64 to cloud metadata'],
    ['64:ff9b:1::1', 'local-use NAT64 prefix'],
    ['64:ff9b:1:ffff:ffff:ffff:ffff:ffff', 'local-use NAT64, last address'],
    ['2001::1', 'Teredo'],
    ['2001:1::1', 'IETF protocol assignments'],
    ['2001:1ff::1', 'IETF protocol assignments, last block'],
    ['3fff::1', 'documentation (RFC 9637)'],
    ['3fff:fff::1', 'documentation (RFC 9637), last block'],
    ['fbff::1', 'unallocated, outside 2000::/3'],
    ['4000::1', 'unallocated, outside 2000::/3'],
    ['1fff::1', 'unallocated, below 2000::/3'],
    ['5f00::1', 'SRv6 segment identifiers'],
    ['2001:db8::1', 'documentation'],
    ['100::1', 'discard-only'],
    ['fc00::1', 'unique local'],
    ['fd12:3456:789a::1', 'unique local'],
    ['fe80::1', 'link-local'],
    ['febf::1', 'link-local, last block'],
    ['fe80::1%eth0', 'link-local with a zone id'],
    ['fec0::1', 'site-local'],
    ['ff02::1', 'multicast'],
  ])('blocks %s (%s)', address => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each([
    '2606:4700:4700::1111',
    '2001:4860:4860::8888',
    '2a00:1450:4001:81b::200e',
    '2001:4800::1',
    '::ffff:8.8.8.8',
    '::ffff:808:808',
    '64:ff9b::808:808',
    '2002:808:808::1',
    '2a01:ffff::1',
    '2000::1',
    '3fff:1000::1',
    '2001:200::1',
    '2001:db9::1',
    '3fff:1000:0:0:0:0:0:1',
  ])('allows the public address %s', address => {
    expect(isBlockedAddress(address)).toBe(false);
  });
});

describe('isBlockedAddress: anything it cannot read', () => {
  it.each([
    '',
    ' ',
    'localhost',
    'example.com',
    '127.1',
    '0x7f.0.0.1',
    '2130706433',
    '01.2.3.4',
    '1.2.3',
    '1.2.3.4.5',
    '256.1.1.1',
    '-1.1.1.1',
    '1.2.3.4 ',
    '[::1]',
    '::g',
    '1:2:3:4:5:6:7:8:9',
    ':::',
    '1::2::3',
    'not an address',
  ])('blocks %j', address => {
    expect(isBlockedAddress(address)).toBe(true);
  });
});
