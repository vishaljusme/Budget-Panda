import test from 'node:test';
import assert from 'node:assert/strict';
import {displayTripCode,normalizeTripCode} from '../src/trip-code.js';
import {guestLink} from '../src/guest-link.js';
test('Trip IDs round-trip through typing, copy and share links',()=>{
  const id='A123BC451234',label='BP-A123-BC45-1234';
  assert.equal(displayTripCode(id),label);
  for(const value of [id,label,'bp a123 bc45 1234'])assert.equal(normalizeTripCode(value),id);
  for(const value of ['',null,'A123-BC45','BP-A123-BC45-G234'])assert.equal(normalizeTripCode(value),'');
  assert.equal(new URL(guestLink('https://example.org/workspace/',null,false,false,id)).searchParams.get('trip'),label);
});
