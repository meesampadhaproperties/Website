const test = require('node:test');
const assert = require('node:assert');
require('../setup');
process.env.CRON_SECRET = 'test-secret-for-meta-state';
const { signDirectState, verifyDirectState, isDirectState, META_MAX_ACCOUNTS } = require('../../lib/meta-direct-state');
const { buildMetaOAuthDialogUrl } = require('../../lib/meta-scopes');

test('the Connect to Meta state is signed, tied to the user and short-lived', () => {
  const s = signDirectState('user-1');
  assert.ok(isDirectState(s));
  assert.deepStrictEqual(verifyDirectState(s), { userId: 'user-1' });
  assert.strictEqual(verifyDirectState(s, new Date(Date.now() + 16 * 60 * 1000)), null); // after 15 minutes
});

test('a forged or edited state is refused', () => {
  const s = signDirectState('user-1');
  const [head, mac] = s.split('.');
  const forged = 'd1.' + Buffer.from(JSON.stringify({ u: 'attacker', x: Date.now() + 1e9, n: 'x' })).toString('base64url') + '.' + mac;
  assert.strictEqual(verifyDirectState(forged), null);
  assert.strictEqual(verifyDirectState(`${head}.${mac}x`), null);
  assert.strictEqual(verifyDirectState('invite-token-abc'), null);   // a client invite token is not a direct state
  assert.strictEqual(verifyDirectState(''), null);
  assert.strictEqual(verifyDirectState(null), null);
  assert.ok(!isDirectState('invite-token-abc'));
});

test('two logins never share a state', () => {
  assert.notStrictEqual(signDirectState('u'), signDirectState('u'));
});

test('at most 5 Facebook accounts', () => {
  assert.strictEqual(META_MAX_ACCOUNTS, 5);
});

test('login link: classic permission list, or a Facebook Login for Business configuration', () => {
  const classic = buildMetaOAuthDialogUrl('123', 'https://x.test/cb', 'st', '');
  assert.match(classic, /scope=pages_show_list/);
  assert.match(classic, /leads_retrieval/);
  assert.doesNotMatch(classic, /config_id/);
  const business = buildMetaOAuthDialogUrl('123', 'https://x.test/cb', 'st', '999');
  assert.match(business, /config_id=999/);
  assert.match(business, /override_default_response_type=true/);
  assert.doesNotMatch(business, /scope=/);
  assert.match(business, /response_type=code/);
  assert.match(business, /state=st/);
});
