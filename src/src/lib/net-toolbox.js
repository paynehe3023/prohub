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
  if (/^\/?\+?\d+$/.test(s)) {
    const p = Number(s.replace('/', ''));
    if (p > 32) throw new Error('前缀长度需在 0–32 之间');
    return p;
  }
  const n = parseIpv4(s);
  if (n === null) throw new Error('掩码格式不对：可填 /24、24、255.255.255.0 或反掩码 0.0.0.255');
  // 0.0.0.0 / 255.255.255.255 既是掩码又是反掩码（/0 与 /32 互为反转），猜错就是整个网段算反，必须明说
  if (n === 0 || n === 0xffffffff) {
    throw new Error(`${s} 既可作掩码也可作反掩码（/0 与 /32 互为反转），有歧义：请直接填 /0 或 /32`);
  }
  const bits = n.toString(2).padStart(32, '0');
  if (/^1*0*$/.test(bits)) return bits.indexOf('0') === -1 ? 32 : bits.indexOf('0');
  if (/^0*1*$/.test(bits)) return 32 - (bits.indexOf('1') === -1 ? 0 : 32 - bits.indexOf('1')); // 反掩码
  throw new Error('掩码不连续（1 和 0 混排），不是合法子网掩码');
}

// 特殊网段标注：私网/回环/CGNAT/链路本地/组播/保留/文档示例/公网
export function classifyIpv4(ipStr) {
  const ip = typeof ipStr === 'number' ? ipStr >>> 0 : parseIpv4(ipStr);
  if (ip === null) return null;
  const inRange = (base, prefix) => {
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    return ((ip & mask) >>> 0) === ((parseIpv4(base) & mask) >>> 0);
  };
  if (ip === 0xffffffff) return '广播地址';
  if (inRange('0.0.0.0', 8)) return '本机/未指定（0.0.0.0/8）';
  if (inRange('10.0.0.0', 8) || inRange('172.16.0.0', 12) || inRange('192.168.0.0', 16)) return '私网';
  if (inRange('127.0.0.0', 8)) return '回环';
  if (inRange('169.254.0.0', 16)) return '链路本地（APIPA）';
  if (inRange('100.64.0.0', 10)) return 'CGNAT 运营商级 NAT';
  if (inRange('192.0.2.0', 24) || inRange('198.51.100.0', 24) || inRange('203.0.113.0', 24)) return '文档示例网段（TEST-NET）';
  if (inRange('198.18.0.0', 15)) return '基准测试网段';
  if (inRange('192.0.0.0', 24) || inRange('192.31.196.0', 24) || inRange('192.52.193.0', 24)
    || inRange('192.12.109.0', 24) || inRange('192.88.99.0', 24) || inRange('192.175.48.0', 24)) {
    return '特殊用途（IETF 协议分配/保留）';
  }
  if (inRange('224.0.0.0', 4)) return '组播';
  if (inRange('240.0.0.0', 4)) return '保留';
  return '公网';
}

export function subnetInfo(ipStr, prefix) {
  const ip = parseIpv4(ipStr);
  if (ip === null) throw new Error('IP 地址格式不对，例如 192.168.1.10');
  if (prefix === null || prefix === undefined || prefix === '' || typeof prefix === 'boolean') {
    throw new Error('前缀长度需在 0–32 之间');
  }
  const p = Number(prefix);
  if (!Number.isInteger(p) || p < 0 || p > 32) throw new Error('前缀长度需在 0–32 之间');
  const mask = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - p);
  const usable = p >= 31 ? total : total - 2;
  return {
    prefix: p,
    cidr: `${ipv4ToString(network)}/${p}`,
    network: ipv4ToString(network),
    broadcast: ipv4ToString(broadcast),
    netmask: ipv4ToString(mask),
    wildcard: ipv4ToString(~mask >>> 0),
    firstHost: ipv4ToString(p >= 31 ? network : network + 1),
    lastHost: ipv4ToString(p >= 31 ? broadcast : broadcast - 1),
    total, usable,
    ipClass: ip >>> 24 < 128 ? 'A' : ip >>> 24 < 192 ? 'B' : ip >>> 24 < 224 ? 'C' : ip >>> 24 < 240 ? 'D（组播）' : 'E（保留）',
    isPrivate: classifyIpv4(ip) === '私网',
    special: classifyIpv4(ip),
    binary: [24, 16, 8, 0].map((s) => ((ip >>> s) & 255).toString(2).padStart(8, '0')).join('.'),
  };
}

export function convertIpv4(input) {
  const s = String(input).trim();
  let n = parseIpv4(s);
  if (n === null) {
    if (/^\+?\d+$/.test(s) && Number(s) <= 4294967295) n = Number(s);
    else if (/^0[xX][0-9a-fA-F]+$/.test(s) && parseInt(s, 16) <= 4294967295) n = parseInt(s, 16);
    else if (/^[01]{32}$/.test(s)) n = parseInt(s, 2);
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
    const m = String(s).trim().replace(/\s*\/\s*/, '/').match(/^([\d.]+)\/(\d{1,3})$/);
    if (!m) return null;
    const info = subnetInfo(m[1], Number(m[2]));
    return { start: parseIpv4(info.network), end: parseIpv4(info.broadcast) };
  };
  let range = parseCidr(startStr);
  let swapped = false;
  if (range) {
    // CIDR 与结束 IP 同时填时二选一，不能静默忽略结束 IP
    if (String(endStr || '').trim()) {
      throw new Error('起始框已填 CIDR，结束 IP 会被忽略：请清空结束 IP，或把起始框改成起始 IP');
    }
  } else {
    const a = parseIpv4(startStr);
    if (a === null) throw new Error('填起始/结束 IP，或在起始框填 CIDR（如 192.168.1.0/24）');
    if (!String(endStr || '').trim()) {
      range = { start: a, end: a }; // 只填一个 IP = 单个地址
    } else {
      const b = parseIpv4(endStr);
      if (b === null) throw new Error('结束 IP 格式不对，例如 192.168.1.100（或清空结束 IP 只展开起始地址）');
      swapped = a > b;
      range = { start: Math.min(a, b), end: Math.max(a, b) };
    }
  }
  const count = range.end - range.start + 1;
  const shown = Math.min(count, cap);
  const list = [];
  for (let i = 0; i < shown; i++) list.push(ipv4ToString((range.start + i) >>> 0));
  return { count, list, truncated: count > cap, swapped };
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
  const raw = String(input).trim();
  // 只接受明确的分隔格式：成对分隔（: - . 空格）、Cisco 点分四位、无分隔。垃圾字符不能被静默吞掉
  const pairForm = /^[0-9A-Fa-f]{2}([:.\-\s][0-9A-Fa-f]{2}){2,5}$/.test(raw);
  const ciscoForm = /^[0-9A-Fa-f]{4}(\.[0-9A-Fa-f]{4}){2}$/.test(raw);
  const bareForm = /^[0-9A-Fa-f]{6}$/.test(raw) || /^[0-9A-Fa-f]{12}$/.test(raw);
  const hex = raw.toUpperCase().replace(/[^0-9A-F]/g, '');
  if ((!pairForm && !ciscoForm && !bareForm) || (hex.length !== 12 && hex.length !== 6)) {
    throw new Error('MAC 应为 12 位十六进制（如 AA:BB:CC:DD:EE:FF、AA-BB-CC-DD-EE-FF、aabb.ccdd.eeff），或只填 6 位 OUI 前缀查厂商（如 00:50:56）');
  }
  const bytes = hex.match(/.{2}/g);
  const ouiOnly = hex.length === 6;
  const mac = bytes.join(':');
  const first = parseInt(bytes[0], 16);
  return {
    mac,
    ouiOnly,
    vendor: OUI[bytes.slice(0, 3).join(':')] || null,
    oui: bytes.slice(0, 3).join(':'),
    isMulticast: !!(first & 1),
    isLocal: !!(first & 2),
    isBroadcast: hex === 'FFFFFFFFFFFF',
    isUnspecified: hex === '000000000000',
    formats: ouiOnly ? {} : {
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
  const rawPrefix = String(prefix || '').trim();
  if (rawPrefix) {
    const pHex = rawPrefix.toUpperCase().replace(/[:\-\s.]/g, '');
    if (/[^0-9A-F]/.test(pHex)) throw new Error(`厂商前缀含非十六进制字符：${rawPrefix}，应如 00:50:56`);
    if (pHex.length !== 6) throw new Error(`厂商前缀需为完整 3 字节（6 位十六进制），如 00:50:56；你填的是 ${pHex.length} 位，已停止生成而不是忽略前缀`);
    const firstByte = parseInt(pHex.slice(0, 2), 16);
    if (firstByte & 1) throw new Error(`前缀 ${rawPrefix} 首字节最低位为 1，是组播地址段，不能用作网卡 MAC，已停止生成`);
    bytes = [...pHex.match(/.{2}/g).map((h) => parseInt(h, 16)), ...bytes.slice(3)];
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
