// 一次性加密密信的浏览器端加解密。
// 安全模型：AES-GCM 256 本地加密；随机链接密钥只放在 URL fragment（# 后），
// fragment 不随请求发往服务器，服务器只存密文，永远接触不到明文与密钥。
// 可选口令与链接密钥共同派生加密密钥（PBKDF2 + HKDF 双因子）：
// 只有链接没口令解不开，只有口令没链接也解不开。

export const SECRET_TEXT_LIMIT = 64 * 1024;
export const SECRET_FILE_LIMIT = 2 * 1024 * 1024;
export const PBKDF2_ITERATIONS = 310000;
const HKDF_INFO = new TextEncoder().encode('prohub-secret-message-v1');

export function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(text) {
  const b64 = String(text || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  return base64ToBytes(padded);
}

async function deriveAesKey(linkKeyBytes, password, salt, iterations) {
  let ikm = linkKeyBytes;
  if (password) {
    const pwKey = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'],
    );
    const pwBits = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, pwKey, 256,
    ));
    ikm = new Uint8Array(linkKeyBytes.length + pwBits.length);
    ikm.set(linkKeyBytes, 0);
    ikm.set(pwBits, linkKeyBytes.length);
  }
  const hkdfKey = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: HKDF_INFO },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// pkg: { type:'text', text } | { type:'file', name, mime, data:base64 }
// 返回可直接发服务器的字段 + 只进链接 fragment 的 linkKey
export async function encryptSecretPackage(pkg, password = '') {
  const linkKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = password ? PBKDF2_ITERATIONS : 0;
  const key = await deriveAesKey(linkKeyBytes, password, salt, iterations);
  const plaintext = new TextEncoder().encode(JSON.stringify(pkg));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));
  return {
    ciphertext: bytesToBase64(ciphertext),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    iterations,
    hasPassword: Boolean(password),
    linkKey: bytesToBase64Url(linkKeyBytes),
  };
}

export async function decryptSecretPackage(payload, linkKey, password = '') {
  const linkKeyBytes = base64UrlToBytes(linkKey);
  if (linkKeyBytes.length !== 32) throw new Error('链接密钥无效');
  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const iterations = payload.hasPassword ? Number(payload.iterations) : 0;
  const key = await deriveAesKey(linkKeyBytes, password, salt, iterations);
  // AES-GCM 认证失败（口令错误/密文被篡改/密钥不对）会在这里抛错
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv }, key, base64ToBytes(payload.ciphertext),
  );
  const pkg = JSON.parse(new TextDecoder().decode(plaintext));
  if (!pkg || (pkg.type !== 'text' && pkg.type !== 'file')) throw new Error('密信内容无效');
  return pkg;
}
