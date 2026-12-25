import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from '../utils/app-error.js';
import {
  isPrivateAddress,
  normalizeWebsiteUrl,
} from './url-validation.js';

describe('url validation', () => {
  it('normalizes a hostname and adds https', () => {
    const parsed = normalizeWebsiteUrl('Example.COM/about/');
    assert.equal(parsed.toString(), 'https://example.com/about');
  });

  it('rejects non-http schemes', () => {
    assert.throws(
      () => normalizeWebsiteUrl('ftp://example.com'),
      (error: unknown) =>
        error instanceof AppError && error.message.includes('http'),
    );
  });

  it('flags loopback and private addresses', () => {
    assert.equal(isPrivateAddress('127.0.0.1'), true);
    assert.equal(isPrivateAddress('10.0.0.8'), true);
    assert.equal(isPrivateAddress('192.168.1.12'), true);
    assert.equal(isPrivateAddress('172.16.0.1'), true);
    assert.equal(isPrivateAddress('8.8.8.8'), false);
  });
});
