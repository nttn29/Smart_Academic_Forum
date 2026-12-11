import assert from 'node:assert/strict';
import test from 'node:test';
import { isNewPasswordValid } from './passwordPolicy.js';

test('new passwords require at least 16 characters, letters and digits, and fit BCrypt', () => {
  assert.equal(isNewPasswordValid('Pass12'), false);
  assert.equal(isNewPasswordValid('StudentPass1234'), false);
  assert.equal(isNewPasswordValid('StudentPass12345'), true);
  assert.equal(isNewPasswordValid('StudentPass12345 '), false);
  assert.equal(isNewPasswordValid('a'.repeat(16)), false);
  assert.equal(isNewPasswordValid('1'.repeat(16)), false);
  assert.equal(isNewPasswordValid('A1' + 'ế'.repeat(23) + 'x'), true);
  assert.equal(isNewPasswordValid('A1' + 'ế'.repeat(24)), false);
});
