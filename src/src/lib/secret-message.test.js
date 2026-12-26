import { describe, it, expect } from 'vitest';
import {
  encryptSecretPackage,
  decryptSecretPackage,
  base64ToBytes,
  bytesToBase64,
} from './secret-message.js';

describe('secret-message 加解密', () => {
  it('文本往返一致，密文不含明文', async () => {
    const secret = '服务器密码是 hunter2-秘密';
    const enc = await encryptSecretPackage({ type: 'text', text: secret });
    expect(enc.ciphertext).not.toContain(secret);
    expect(atob(enc.ciphertext)).not.toContain('hunter2');
    const pkg = await decryptSecretPackage(enc, enc.linkKey);
    expect(pkg).toEqual({ type: 'text', text: secret });
  });

  it('文件包往返一致（文件名/类型在加密包内）', async () => {
    const data = bytesToBase64(new Uint8Array([1, 2, 3, 250, 251]));
    const enc = await encryptSecretPackage({ type: 'file', name: '密钥.txt', mime: 'text/plain', data });
    expect(atob(enc.ciphertext)).not.toContain('密钥');
    const pkg = await decryptSecretPackage(enc, enc.linkKey);
    expect(pkg.name).toBe('密钥.txt');
    expect([...base64ToBytes(pkg.data)]).toEqual([1, 2, 3, 250, 251]);
  });

  it('口令双因子：只有链接没口令解不开，口令错也解不开', async () => {
    const enc = await encryptSecretPackage({ type: 'text', text: '双因子' }, 'correct-password');
    await expect(decryptSecretPackage(enc, enc.linkKey)).rejects.toThrow();
    await expect(decryptSecretPackage(enc, enc.linkKey, 'wrong-password')).rejects.toThrow();
    const pkg = await decryptSecretPackage(enc, enc.linkKey, 'correct-password');
    expect(pkg.text).toBe('双因子');
  });

  it('只有口令没链接密钥解不开', async () => {
    const enc = await encryptSecretPackage({ type: 'text', text: '双因子' }, 'pw');
    const other = await encryptSecretPackage({ type: 'text', text: '别的' });
    await expect(decryptSecretPackage(enc, other.linkKey, 'pw')).rejects.toThrow();
  });

  it('篡改密文解密失败（GCM 认证）', async () => {
    const enc = await encryptSecretPackage({ type: 'text', text: '不可篡改' });
    const bytes = base64ToBytes(enc.ciphertext);
    bytes[0] ^= 0xff;
    const tampered = { ...enc, ciphertext: bytesToBase64(bytes) };
    await expect(decryptSecretPackage(tampered, enc.linkKey)).rejects.toThrow();
  });

  it('每次加密的链接密钥/IV/盐都随机', async () => {
    const a = await encryptSecretPackage({ type: 'text', text: 'same' });
    const b = await encryptSecretPackage({ type: 'text', text: 'same' });
    expect(a.linkKey).not.toBe(b.linkKey);
    expect(a.iv).not.toBe(b.iv);
    expect(a.salt).not.toBe(b.salt);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });
});
