import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getHealthStatus } from './health-service.js';

describe('getHealthStatus', () => {
  it('reports degraded when MongoDB is not connected', () => {
    const health = getHealthStatus();

    assert.equal(health.service, 'flowpilot-api');
    assert.equal(health.mongo, 'disconnected');
    assert.equal(health.status, 'degraded');
  });
});
