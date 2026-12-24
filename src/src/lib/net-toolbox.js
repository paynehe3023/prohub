// 网络小工具纯逻辑：IPv4 子网/转换/范围展开、MAC 厂商查询与生成、IPv6 ULA
export function parseIpv4(s) {
  const parts = String(s).trim().split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}
export const ipv4ToString = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');

// 掩码任意写法 → 前缀长度：/24、24、255.255.255.0、反掩码 0.0.0.255
export function parseMask(input) {
  const s = String(input).trim();
  if (/^\/?\d{1,2}$/.test(s)) {
    const p = Number(s.replace('/', ''));
    if (p > 32) throw new Error('前缀长度需在 0–32 之间');
    return p;
  }
  const n = parseIpv4(s);
  if (n === null) throw new Error('掩码格式不对：可填 /24、24、255.255.255.0 或反掩码 0.0.0.255');
  const bits = n.toString(2).padStart(32, '0');
  if (/^1*0*$/.test(bits)) return bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
  if (/^0*1*$/.test(bits)) return 32 - (bits.indexOf('1') === -1 ? 0 : 32 - bits.indexOf('1')); // 反掩码
  throw new Error('掩码不连续（1 和 0 混排），不是合法子网掩码');
}

export function subnetInfo(ipStr, prefix) {
  const ip = parseIpv4(ipStr);
  if (ip === null) throw new Error('IP 地址格式不对，例如 192.168.1.10');
  const p = Number(prefix);
  if (!Number.isInteger(p) || p < 0 || p > 32) throw new Error('前缀长度需在 0–32 之间');
  const mask = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - p);
  const usable = p >= 31 ? total : total - 2;
  return {
    cidr: `${ipv4ToString(network)}/${p}`,
    network: ipv4ToString(network),
    broadcast: ipv4ToString(broadcast),
    netmask: ipv4ToString(mask),
    wildcard: ipv4ToString(~mask >>> 0),
    firstHost: ipv4ToString(p >= 31 ? network : network + 1),
    lastHost: ipv4ToString(p >= 31 ? broadcast : broadcast - 1),
    total, usable,
    ipClass: ip >>> 24 < 128 ? 'A' : ip >>> 24 < 192 ? 'B' : ip >>> 24 < 224 ? 'C' : ip >>> 24 < 240 ? 'D（组播）' : 'E（保留）',
    isPrivate: /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ipv4ToString(ip)),
    binary: [24, 16, 8, 0].map((s) => ((ip >>> s) & 255).toString(2).padStart(8, '0')).join('.'),
  };
}

export function convertIpv4(input) {
  const s = String(input).trim();
  let n = parseIpv4(s);
  if (n === null) {
    if (/^\d+$/.test(s) && Number(s) <= 4294967295) n = Number(s);
    else if (/^0x[0-9a-fA-F]{1,8}$/.test(s)) n = parseInt(s, 16);
    else if (/^[01]{8}(\.[01]{8}){3}$/.test(s)) n = s.split('.').reduce((a, p) => a * 256 + parseInt(p, 2), 0);
    else throw new Error('识别不了：支持点分十进制、整数、0x 十六进制、二进制');
  }
  n = n >>> 0;
  return {
    dotted: ipv4ToString(n),
    integer: String(n),
    hex: '0x' + n.toString(16).toUpperCase().padStart(8, '0'),
    binary: [24, 16, 8, 0].map((sh) => ((n >>> sh) & 255).toString(2).padStart(8, '0')).join('.'),
    ipv6Mapped: `::ffff:${ipv4ToString(n)}`,
    reverseDns: ipv4ToString(n).split('.').reverse().join('.') + '.in-addr.arpa',
  };
}

export function expandRange(startStr, endStr, cap = 1024) {
  const parseCidr = (s) => {
    const m = String(s).trim().match(/^([\d.]+)\/(\d{1,2})$/);
    if (!m) return null;
    const info = subnetInfo(m[1], Number(m[2]));
    return { start: parseIpv4(info.network), end: parseIpv4(info.broadcast) };
  };
  let range = parseCidr(startStr);
  if (!range) {
    const a = parseIpv4(startStr), b = parseIpv4(endStr);
    if (a === null || b === null) throw new Error('填起始/结束 IP，或在起始框填 CIDR（如 192.168.1.0/24）');
    range = { start: Math.min(a, b), end: Math.max(a, b) };
  }
  const count = range.end - range.start + 1;
  const shown = Math.min(count, cap);
  const list = [];
  for (let i = 0; i < shown; i++) list.push(ipv4ToString((range.start + i) >>> 0));
  return { count, list, truncated: count > cap };
}

// 常见厂商 OUI 前缀（内置子集，查不到不代表不存在）
const OUI = {
  '00:00:0C': 'Cisco', '00:1A:2B': 'Cisco', '00:50:56': 'VMware', '00:0C:29': 'VMware',
  '52:54:00': 'QEMU/KVM', '08:00:27': 'VirtualBox', '00:15:5D': 'Hyper-V',
  'B8:27:EB': 'Raspberry Pi', 'DC:A6:32': 'Raspberry Pi', 'E4:5F:01': 'Raspberry Pi',
  '00:1B:21': 'Intel', '3C:97:0E': 'Intel', 'A0:36:9F': 'Intel', '8C:8D:28': 'Intel',
  '00:14:22': 'Dell', 'F8:BC:12': 'Dell', '00:1E:C9': 'Dell',
  '00:1E:0B': 'HP', '3C:D9:2B': 'HP', '00:23:7D': 'HP',
  '00:21:CC': 'Lenovo', '54:EE:75': 'Lenovo', 'E8:6A:64': 'Lenovo',
  '28:6D:CD': 'Apple', '3C:15:C2': 'Apple', 'F0:18:98': 'Apple', 'AC:BC:32': 'Apple', '00:1F:F3': 'Apple', 'D0:03:4B': 'Apple',
  '5C:3C:27': 'Samsung', '8C:77:12': 'Samsung', '00:12:47': 'Samsung', 'E8:50:8B': 'Samsung',
  '00:E0:FC': 'Huawei', '28:6E:D4': 'Huawei', '48:DB:50': 'Huawei', '00:18:82': 'Huawei',
  '64:CC:2E': 'Xiaomi', '28:6C:07': 'Xiaomi', 'F8:A4:5F': 'Xiaomi', '50:8F:4C': 'Xiaomi',
  '00:1D:0F': 'TP-Link', '50:C7:BF': 'TP-Link', 'A4:2B:B0': 'TP-Link', 'EC:08:6B': 'TP-Link',
  '00:1F:33': 'Netgear', '20:4E:7F': 'Netgear',
  '00:24:A5': 'H3C', '00:0F:E2': 'H3C',
  '00:1A:A0': 'Dell', '00:26:B9': 'Dell',
  'F4:F5:D8': 'Google', '3C:5A:B4': 'Google', '94:EB:2C': 'Google',
  '74:C2:46': 'Amazon', 'FC:A1:83': 'Amazon', '68:54:FD': 'Amazon',
  '00:17:C4': 'Microsoft', '7C:1E:52': 'Microsoft', '28:18:78': 'Microsoft',
  '24:0A:C4': 'Espressif（ESP32）', '30:AE:A4': 'Espressif（ESP32）', 'A4:CF:12': 'Espressif（ESP32）',
  '00:04:4B': 'NVIDIA', '48:B0:2D': 'NVIDIA',
  '00:10:18': 'Broadcom', '00:1A:11': 'Google',
  'B0:BE:76': 'TP-Link', '14:CC:20': 'TP-Link',
  '00:0A:EB': 'TP-Link', '6C:5A:B0': 'Xiaomi',
  'AC:CF:85': 'Apple', '98:01:A7': 'Apple',
  '00:26:5E': 'Hon Hai/Foxconn', 'E8:9A:8F': 'Hon Hai/Foxconn',
  '00:E0:4C': 'Realtek', '52:54:4C': 'Realtek',
  '00:1C:C0': 'Intel', '00:24:D7': 'Intel',
  'D8:BB:C1': 'Micro-Star/MSI', '00:16:17': 'MSI',
  '1C:1B:0D': 'Gigabyte', '00:24:1D': 'Gigabyte',
  '00:14:85': 'ASUS', '1C:87:2C': 'ASUS', '2C:56:DC': 'ASUS',
};
export function lookupMac(input) {
  const hex = String(input).trim().toUpperCase().replace(/[^0-9A-F]/g, '');
  if (hex.length !== 12) throw new Error('MAC 应为 12 位十六进制，如 AA:BB:CC:DD:EE:FF');
  const bytes = hex.match(/.{2}/g);
  const mac = bytes.join(':');
  const first = parseInt(bytes[0], 16);
  return {
    mac,
    vendor: OUI[bytes.slice(0, 3).join(':')] || null,
    oui: bytes.slice(0, 3).join(':'),
    isMulticast: !!(first & 1),
    isLocal: !!(first & 2),
    formats: {
      colon: mac,
      hyphen: bytes.join('-'),
      cisco: `${hex.slice(0, 4)}.${hex.slice(4, 8)}.${hex.slice(8)}`.toLowerCase(),
      bare: hex,
    },
  };
}

export function generateMac({ local = true, prefix = '' } = {}) {
  const rand = new Uint8Array(6);
  crypto.getRandomValues(rand);
  let bytes = [...rand];
  const pHex = prefix.toUpperCase().replace(/[^0-9A-F]/g, '');
  if (pHex.length >= 6) {
    bytes = [...pHex.slice(0, 6).match(/.{2}/g).map((h) => parseInt(h, 16)), ...bytes.slice(3)];
  } else {
    bytes[0] = (bytes[0] & 0xfc) | (local ? 0x02 : 0x00); // 单播 + 本地管理位
  }
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(':');
}

export function generateUla() {
  const rand = new Uint8Array(5);
  crypto.getRandomValues(rand);
  const hex = [...rand].map((b) => b.toString(16).padStart(2, '0')).join('');
  const prefix = `fd${hex.slice(0, 2)}:${hex.slice(2, 6)}:${hex.slice(6, 10)}::/48`;
  return { prefix, example: prefix.replace('::/48', '::1'), subnetExample: prefix.replace('::/48', ':1::/64') };
}
