import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { secureStorage } from '../secureStorage';

// ─── secureStorage ────────────────────────────────────────────────────────────

describe('secureStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  // ── setItem / getItem round-trip ────────────────────────────────────────────

  describe('setItem + getItem round-trip', () => {
    it('stores and retrieves a plain string', async () => {
      await secureStorage.setItem('k', 'hello');
      expect(await secureStorage.getItem('k')).toBe('hello');
    });

    it('stores an empty string and retrieves it', async () => {
      await secureStorage.setItem('k', '');
      expect(await secureStorage.getItem('k')).toBe('');
    });

    it('stores and retrieves a JSON string', async () => {
      const payload = JSON.stringify({ x: 1, y: 'two', z: true });
      await secureStorage.setItem('json', payload);
      expect(await secureStorage.getItem('json')).toBe(payload);
    });

    it('stores and retrieves a long string', async () => {
      const long = 'A'.repeat(10_000);
      await secureStorage.setItem('long', long);
      expect(await secureStorage.getItem('long')).toBe(long);
    });

    it('stores values with the enc2: prefix in localStorage', async () => {
      await secureStorage.setItem('k', 'secret');
      const raw = localStorage.getItem('k');
      expect(raw).not.toBeNull();
      expect(raw!.startsWith('enc2:')).toBe(true);
    });

    it('raw value differs from plaintext (actually encrypted)', async () => {
      await secureStorage.setItem('k', 'secret');
      const raw = localStorage.getItem('k');
      expect(raw).not.toBe('secret');
    });

    it('two setItem calls for the same key overwrite each other', async () => {
      await secureStorage.setItem('k', 'first');
      await secureStorage.setItem('k', 'second');
      expect(await secureStorage.getItem('k')).toBe('second');
    });

    it('independent keys do not interfere', async () => {
      await secureStorage.setItem('a', 'alpha');
      await secureStorage.setItem('b', 'beta');
      expect(await secureStorage.getItem('a')).toBe('alpha');
      expect(await secureStorage.getItem('b')).toBe('beta');
    });
  });

  // ── getItem edge cases ──────────────────────────────────────────────────────

  describe('getItem', () => {
    it('returns null for a missing key', async () => {
      expect(await secureStorage.getItem('no-such-key')).toBeNull();
    });

    it('returns raw value for legacy plaintext (no prefix)', async () => {
      localStorage.setItem('legacy', 'plain value');
      expect(await secureStorage.getItem('legacy')).toBe('plain value');
    });

    it('handles legacy value that looks like arbitrary text', async () => {
      localStorage.setItem('old', '{"foo":42}');
      expect(await secureStorage.getItem('old')).toBe('{"foo":42}');
    });

    it('does not remove the key when enc2: ciphertext is corrupt, just returns null', async () => {
      localStorage.setItem('bad', 'enc2:not-valid-base64-ciphertext!!');
      const result = await secureStorage.getItem('bad');
      expect(result).toBeNull();
      // A falha pode ser o IndexedDB indisponivel nesta aba, nao dado
      // corrompido — nao apaga a chave do usuario.
      expect(localStorage.getItem('bad')).toBe('enc2:not-valid-base64-ciphertext!!');
    });

    it('returns null without removing for the legacy enc1: (sessionStorage-key) scheme', async () => {
      localStorage.setItem('old-session', 'enc1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
      const result = await secureStorage.getItem('old-session');
      expect(result).toBeNull();
      expect(localStorage.getItem('old-session')).toBe('enc1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    });
  });

  // ── setItem failure: no plaintext fallback ──────────────────────────────────

  describe('setItem failure', () => {
    it('throws instead of falling back to plaintext when encryption fails', async () => {
      const encryptSpy = vi
        .spyOn(crypto.subtle, 'encrypt')
        .mockRejectedValueOnce(new Error('falha simulada de cifragem'));
      await expect(secureStorage.setItem('k', 'secret')).rejects.toThrow();
      expect(localStorage.getItem('k')).toBeNull();
      encryptSpy.mockRestore();
    });
  });

  // ── removeItem ──────────────────────────────────────────────────────────────

  describe('removeItem', () => {
    it('removes a stored key', async () => {
      await secureStorage.setItem('del', 'value');
      secureStorage.removeItem('del');
      expect(await secureStorage.getItem('del')).toBeNull();
    });

    it('does not throw when key does not exist', () => {
      expect(() => secureStorage.removeItem('ghost')).not.toThrow();
    });

    it('is synchronous (no Promise returned)', () => {
      const returnValue = secureStorage.removeItem('any');
      expect(returnValue).toBeUndefined();
    });
  });

  // ── getRawItem ──────────────────────────────────────────────────────────────

  describe('getRawItem', () => {
    it('returns the raw (encrypted) localStorage value', async () => {
      await secureStorage.setItem('raw', 'hello');
      const raw = secureStorage.getRawItem('raw');
      expect(raw).not.toBeNull();
      expect(raw!.startsWith('enc2:')).toBe(true);
    });

    it('returns null for missing key', () => {
      expect(secureStorage.getRawItem('missing')).toBeNull();
    });

    it('returns raw legacy value without modification', () => {
      localStorage.setItem('legacy', 'plain');
      expect(secureStorage.getRawItem('legacy')).toBe('plain');
    });

    it('is synchronous (returns a string, not a Promise)', async () => {
      await secureStorage.setItem('sync', 'v');
      const result = secureStorage.getRawItem('sync');
      expect(typeof result).toBe('string');
    });
  });
});
