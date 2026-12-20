import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, createAndroidSession } from '../src/services/androidSession.ts';

function device() {
  const disk = new Map<string, string>();
  const legacy = new Map<string, string>();
  const faults = {
    rejectAllWrites: false,
    rejectDeleteOnV2: false,
    ignoreWrites: false,
    rejectLegacyRead: false,
  };
  const id = (key: string, options?: { keychainService?: string }) =>
    (options?.keychainService ?? 'key_v1') + '/' + key;
  const secure = {
    async setItemAsync(key: string, value: string, options?: { keychainService?: string }) {
      if (!options?.keychainService || options.keychainService === 'key_v1' || faults.rejectAllWrites) {
        throw new Error("ExpoSecureStore.setValueWithKeyAsync: Could not encrypt the value for key '" + key + "'");
      }
      if (!faults.ignoreWrites) disk.set(id(key, options), value);
    },
    async getItemAsync(key: string, options?: { keychainService?: string }) {
      if (faults.rejectLegacyRead && !options) throw new Error('Cannot read old key');
      return disk.get(id(key, options)) ?? null;
    },
    async deleteItemAsync(key: string, options?: { keychainService?: string }) {
      if (faults.rejectDeleteOnV2 && options?.keychainService === 'hsmibot.mobile.auth.v2') {
        throw new Error('Cannot delete corrupted key');
      }
      disk.delete(id(key, options));
    },
  };
  // No plaintext writer is available to the Android session store.
  const open = () => createAndroidSession(secure, {
    async getItem(key) { return legacy.get(key) ?? null; },
    async multiRemove(keys) { keys.forEach(key => legacy.delete(key)); },
  });
  return { disk, legacy, faults, open, secure };
}

const empty = { access: null, refresh: null };

test('login works with a broken default Android key and survives restart', async () => {
  const { secure, disk, open } = device();
  await assert.rejects(secure.setItemAsync(ACCESS_TOKEN_KEY, 'a'), /Could not encrypt/);
  const session = open();
  await session.signIn('a', 'r');
  assert.equal(disk.size, 1);
  assert.equal(session.isTemporary(), false);
  assert.deepEqual(await open().read(), { access: 'a', refresh: 'r' });
});

test('a fresh login replaces unreadable legacy credentials without reading them', async () => {
  const { disk, faults, open } = device();
  disk.set('key_v1/' + REFRESH_TOKEN_KEY, 'old');
  faults.rejectLegacyRead = true;
  const session = open();
  await assert.rejects(session.read());
  await session.signIn('new');
  assert.deepEqual(await open().read(), { access: 'new', refresh: null });
  assert.equal(disk.size, 1);
});

test('upgrades both legacy session formats and removes obsolete copies', async () => {
  for (const encrypted of [true, false]) {
    const { disk, legacy, open } = device();
    legacy.set(ACCESS_TOKEN_KEY, 'old-a');
    legacy.set(REFRESH_TOKEN_KEY, 'old-r');
    if (encrypted) {
      disk.set('key_v1/' + ACCESS_TOKEN_KEY, 'a');
      disk.set('key_v1/' + REFRESH_TOKEN_KEY, 'r');
    }
    const expected = encrypted ? { access: 'a', refresh: 'r' } : { access: 'old-a', refresh: 'old-r' };
    assert.deepEqual(await open().read(), expected);
    assert.equal(legacy.size, 0);
    assert.equal(disk.size, 1);
    assert.deepEqual(await open().read(), expected);
  }
});

test('if every key fails, login and refresh work only in memory until logout', async () => {
  const { disk, faults, open } = device();
  const session = open();
  await session.signIn('previous', 'previous-r');
  faults.rejectAllWrites = true;
  await session.signIn('a', 'r');
  assert.equal(session.isTemporary(), true);
  assert.deepEqual(await session.read(), { access: 'a', refresh: 'r' });
  assert.equal(await session.rotate('r', 'b', 's'), true);
  assert.deepEqual(await session.read(), { access: 'b', refresh: 's' });
  assert.equal(disk.size, 0);
  assert.deepEqual(await open().read(), empty);
  await session.clear();
  assert.deepEqual(await session.read(), empty);
  assert.equal(await session.rotate('s', 'late'), false);
});

test('read-back catches silent write failure and the next refresh can persist again', async () => {
  const { open, faults } = device();
  const session = open();
  await session.signIn('a', 'r');
  faults.ignoreWrites = true;
  assert.equal(await session.rotate('r', 'b', 's'), true);
  assert.equal(session.isTemporary(), true);
  assert.deepEqual(await open().read(), empty);
  faults.ignoreWrites = false;
  assert.equal(await session.rotate('s', 'c'), true);
  assert.equal(session.isTemporary(), false);
  assert.deepEqual(await open().read(), { access: 'c', refresh: 's' });
});

test('late refresh cannot overwrite another account or restore a signed-out session', async () => {
  const { open, disk } = device();
  const session = open();
  await session.signIn('a', 'r');
  await session.signIn('b', 's');
  assert.equal(await session.rotate('r', 'late', 'new-r'), false);
  assert.deepEqual(await session.read(), { access: 'b', refresh: 's' });
  await session.clear();
  assert.equal(await session.rotate('s', 'late'), false);
  assert.equal(disk.size, 0);
  assert.deepEqual(await open().read(), empty);
});

test('if set and delete both fail on v2 keychain, signIn still works in memory', async () => {
  const { faults, open } = device();
  const session = open();
  faults.rejectAllWrites = true;
  faults.rejectDeleteOnV2 = true;
  await session.signIn('mem-a', 'mem-r');
  assert.equal(session.isTemporary(), true);
  assert.deepEqual(await session.read(), { access: 'mem-a', refresh: 'mem-r' });
});

test('corrupted session JSON is cleared cleanly without throwing', async () => {
  const { disk, open } = device();
  disk.set('hsmibot.mobile.auth.v2/hsmibot_mobile_session', '{not-valid-json');
  const session = open();
  assert.deepEqual(await session.read(), empty);
  assert.equal(disk.size, 0);
});
