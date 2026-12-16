import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceMessage} from '../src/service-message.js';

test('provider diagnostics, object names and response details stay out of the UI', () => {
  const internal='internal diagnostic with a private value';
  for (const code of ['XX000', '23505', 'P0001', 'unrecognized']) {
    const result=serviceMessage({code,message:internal,details:internal,hint:internal});
    assert.ok(result && !result.includes(internal));
  }
});

test('expected invitation, recovery, import and retry messages remain actionable', () => {
  const message='No pending family invitation matches this account.';
  assert.equal(serviceMessage({message,code:'P0001'}),message);
  const conflict='Row 12 conflicts with an existing record ID. No records were imported.';
  assert.equal(serviceMessage({message:conflict}),conflict);
  assert.match(serviceMessage({code:'otp_expired'}),/Request another/);
  assert.match(serviceMessage({status:429}),/later/);
});
