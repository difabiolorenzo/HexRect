import test from 'node:test';
import assert from 'node:assert/strict';
import { VERSION } from '../../../src/engine/index.js';

test('le moteur se charge sans DOM', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});
