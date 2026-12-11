import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  activateVault,
  activeVault,
  addVault,
  defaultRegistry,
  isRegistry,
  LEGACY_DB_FILE,
  LEGACY_KEY_REF,
  providerKeyRef,
  removeVault,
  renameVault,
  type VaultMeta,
} from '../src/database/vault-registry.ts';

function vault(id: string): VaultMeta {
  return { id, name: id, icon: 'book', createdAt: 1, dbFile: `${id}.db`, keyRef: LEGACY_KEY_REF };
}

test('a fresh registry points at the legacy encrypted database and key', () => {
  const registry = defaultRegistry(123);
  assert.equal(registry.activeId, 'default');
  assert.deepEqual(activeVault(registry), { id: 'default', name: 'Personal Study', icon: 'book', createdAt: 123, dbFile: LEGACY_DB_FILE, keyRef: LEGACY_KEY_REF });
});

test('vaults can be added, activated and renamed without changing the active one on add', () => {
  const base = defaultRegistry(1);
  const withSecond = addVault(base, vault('alpha'));
  assert.equal(withSecond.activeId, 'default');
  assert.equal(withSecond.vaults.length, 2);
  const active = activateVault(withSecond, 'alpha');
  assert.equal(active.activeId, 'alpha');
  assert.equal(activateVault(active, 'missing').activeId, 'alpha');
  const renamed = renameVault(active, 'alpha', 'Work', 'work');
  assert.equal(renamed.vaults.find((entry) => entry.id === 'alpha')?.name, 'Work');
});

test('removing the active vault falls back to the first remaining vault', () => {
  const base = addVault(addVault(defaultRegistry(1), vault('a')), vault('b'));
  const active = activateVault(base, 'a');
  const removed = removeVault(active, 'a');
  assert.deepEqual(removed.vaults.map((entry) => entry.id), ['default', 'b']);
  assert.equal(removed.activeId, 'default');
});

test('removing the last remaining vault leaves an empty registry for recreation', () => {
  const removed = removeVault(defaultRegistry(1), 'default');
  assert.deepEqual(removed.vaults, []);
  assert.equal(removed.activeId, '');
});

test('provider key references are scoped per vault', () => {
  assert.equal(providerKeyRef('default'), 'knoveliq.provider.key.default');
  assert.notEqual(providerKeyRef('a'), providerKeyRef('b'));
});

test('registry validation rejects malformed metadata', () => {
  assert.equal(isRegistry(defaultRegistry(1)), true);
  assert.equal(isRegistry(null), false);
  assert.equal(isRegistry({ version: 1, activeId: 'x', vaults: [{ id: 'x' }] }), false);
  assert.equal(isRegistry({ version: 2, activeId: 'x', vaults: [] }), false);
});
