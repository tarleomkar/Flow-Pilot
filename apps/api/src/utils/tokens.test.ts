import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOpaqueToken, hashToken } from './token-hash.js';

describe('token helpers', () => {
  it('hashes the same token to the same digest', () => {
    const token = createOpaqueToken();
    assert.equal(hashToken(token), hashToken(token));
  });

  it('creates unique opaque tokens', () => {
    assert.notEqual(createOpaqueToken(), createOpaqueToken());
  });
});
