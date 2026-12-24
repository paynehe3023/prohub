// X.509 证书解析（纯前端 ASN.1 DER 解析）：主体/颁发者/有效期/SAN/签名算法/公钥
const OID_NAMES = {
  '2.5.4.3': 'CN 通用名', '2.5.4.6': 'C 国家', '2.5.4.7': 'L 城市', '2.5.4.8': 'ST 省/州',
  '2.5.4.10': 'O 组织', '2.5.4.11': 'OU 部门', '2.5.4.5': '序列号名', '1.2.840.113549.1.9.1': '邮箱',
  '1.2.840.113549.1.1.11': 'SHA256withRSA', '1.2.840.113549.1.1.12': 'SHA384withRSA',
  '1.2.840.113549.1.1.13': 'SHA512withRSA', '1.2.840.113549.1.1.5': 'SHA1withRSA',
  '1.2.840.10045.4.3.2': 'ECDSA-SHA256', '1.2.840.10045.4.3.3': 'ECDSA-SHA384',
  '1.2.840.113549.1.1.1': 'RSA', '1.2.840.10045.2.1': 'EC 椭圆曲线', '1.3.101.112': 'Ed25519',
  '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521',
  '2.5.29.17': 'SAN 备用名', '2.5.29.19': '基本约束', '2.5.29.15': '密钥用途', '2.5.29.37': '扩展密钥用途',
};

function readLen(buf, pos) {
  let len = buf[pos++];
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[pos++];
  }
  return [len, pos];
}
function readTlv(buf, pos) {
  const tag = buf[pos++];
  const [len, start] = readLen(buf, pos);
  return { tag, start, end: start + len, next: start + len };
}
function children(buf, start, end) {
  const out = [];
  let pos = start;
  while (pos < end) { const t = readTlv(buf, pos); out.push(t); pos = t.next; }
  return out;
}
function oidStr(buf, t) {
  const bytes = buf.slice(t.start, t.end);
  const parts = [Math.floor(bytes[0] / 40), bytes[0] % 40];
  let v = 0;
  for (let i = 1; i < bytes.length; i++) {
    v = v * 128 + (bytes[i] & 0x7f);
    if (!(bytes[i] & 0x80)) { parts.push(v); v = 0; }
  }
  return parts.join('.');
}
function strVal(buf, t) {
  const bytes = buf.slice(t.start, t.end);
  if (t.tag === 0x1e) { // BMPString UTF-16BE
    let s = '';
    for (let i = 0; i < bytes.length; i += 2) s += String.fromCharCode(bytes[i] * 256 + bytes[i + 1]);
    return s;
  }
  return new TextDecoder().decode(bytes);
}
function parseName(buf, t) {
  const items = [];
  for (const set of children(buf, t.start, t.end)) {
    for (const seq of children(buf, set.start, set.end)) {
      const [oidT, valT] = children(buf, seq.start, seq.end);
      const oid = oidStr(buf, oidT);
      items.push({ oid, label: OID_NAMES[oid] || oid, value: strVal(buf, valT) });
    }
  }
  return items;
}
function parseTime(buf, t) {
  const s = strVal(buf, t);
  let m;
  if (t.tag === 0x17) { // UTCTime YYMMDDHHMMSSZ
    m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
    const year = Number(m[1]) < 50 ? 2000 + Number(m[1]) : 1900 + Number(m[1]);
    return new Date(Date.UTC(year, m[2] - 1, m[3], m[4], m[5], m[6]));
  }
  m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/); // GeneralizedTime
  return new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]));
}

export function parseCertificate(pem) {
  const b64 = pem.replace(/-----BEGIN CERTIFICATE-----/, '').replace(/-----END CERTIFICATE-----/, '').replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length < 100) throw new Error('没识别到证书，请粘贴完整的 PEM（-----BEGIN CERTIFICATE----- 开头）');
  const bin = atob(b64);
  const buf = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const cert = readTlv(buf, 0);
  const [tbs, sigAlg] = children(buf, cert.start, cert.end);
  const tbsKids = children(buf, tbs.start, tbs.end);
  let i = 0;
  if (tbsKids[0].tag === 0xa0) i = 1; // version [0]
  const serialT = tbsKids[i++];
  const serial = [...buf.slice(serialT.start, serialT.end)].map((b) => b.toString(16).padStart(2, '0')).join(':').toUpperCase();
  i++; // signature alg inside tbs
  const issuer = parseName(buf, tbsKids[i++]);
  const validity = children(buf, tbsKids[i].start, tbsKids[i].end); i++;
  const notBefore = parseTime(buf, validity[0]);
  const notAfter = parseTime(buf, validity[1]);
  const subject = parseName(buf, tbsKids[i++]);
  const spki = children(buf, tbsKids[i].start, tbsKids[i].end); i++;
  const spkiAlgKids = children(buf, spki[0].start, spki[0].end);
  const keyOid = oidStr(buf, spkiAlgKids[0]);
  let keyInfo = OID_NAMES[keyOid] || keyOid;
  if (keyOid === '1.2.840.113549.1.1.1') {
    // BIT STRING 里是 RSAPublicKey SEQ { modulus, exponent }
    const bitStr = spki[1];
    const rsaSeq = readTlv(buf, bitStr.start + 1);
    const [modT] = children(buf, rsaSeq.start, rsaSeq.end);
    let modBytes = buf.slice(modT.start, modT.end);
    while (modBytes.length && modBytes[0] === 0) modBytes = modBytes.slice(1);
    keyInfo = `RSA ${modBytes.length * 8} 位`;
  } else if (keyOid === '1.2.840.10045.2.1' && spkiAlgKids[1]) {
    const curveOid = oidStr(buf, spkiAlgKids[1]);
    keyInfo = `EC ${OID_NAMES[curveOid] || curveOid}`;
  }
  // extensions [3]
  let san = [];
  for (; i < tbsKids.length; i++) {
    if (tbsKids[i].tag !== 0xa3) continue;
    const extSeq = children(buf, tbsKids[i].start, tbsKids[i].end)[0];
    for (const ext of children(buf, extSeq.start, extSeq.end)) {
      const kids = children(buf, ext.start, ext.end);
      if (oidStr(buf, kids[0]) !== '2.5.29.17') continue;
      const valT = kids[kids.length - 1];
      const sanSeq = readTlv(buf, valT.start);
      for (const name of children(buf, sanSeq.start, sanSeq.end)) {
        if (name.tag === 0x82) san.push(new TextDecoder().decode(buf.slice(name.start, name.end)));
        else if (name.tag === 0x87) san.push([...buf.slice(name.start, name.end)].join('.'));
      }
    }
  }
  const sigOid = oidStr(buf, children(buf, sigAlg.start, sigAlg.end)[0]);
  const now = Date.now();
  return {
    subject, issuer, serial, notBefore, notAfter, san,
    signatureAlgorithm: OID_NAMES[sigOid] || sigOid,
    publicKey: keyInfo,
    daysLeft: Math.floor((notAfter - now) / 86400000),
    expired: now > notAfter, notYetValid: now < notBefore,
    fingerprint: null, // 异步计算，见 sha256Fingerprint
    der: buf,
  };
}

export async function sha256Fingerprint(der) {
  const hash = await crypto.subtle.digest('SHA-256', der);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(':').toUpperCase();
}
