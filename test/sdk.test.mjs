// Runs against dist/, so build first: npm run build && npm test
// Never calls the real API: a small server on 127.0.0.1 stands in for it.
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ShegerPay, * as esm from '../dist/esm/shegerpay.js';

const cjs = createRequire(import.meta.url)('../dist/cjs/shegerpay.js');
const { AuthenticationError, ShegerPayError, ValidationError, verifyRedirectSignature, verifyWebhookSignature } = esm;

// ---------- the pretend server ----------

const KEY = 'sk_test_example';
let server;
let base;
let seen; // the last request
let answer; // what to answer next: { status, body, headers, slow }
let shegerpay;

before(async () => {
  server = createServer((req, res) => {
    const parts = [];
    req.on('data', (part) => parts.push(part));
    req.on('end', () => {
      const url = new URL(req.url, 'http://127.0.0.1');
      seen = {
        method: req.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        headers: req.headers,
        bytes: Buffer.concat(parts),
      };
      const { status = 200, body = {}, headers = {}, slow } = answer;
      res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
      if (slow) return res.write('{'); // the headers come, the rest never does
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    });
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  seen = undefined;
  answer = {};
  shegerpay = new ShegerPay(KEY, { baseUrl: base });
});

/** The request that arrived: method, path, key, and the JSON body when there should be one. */
function arrived(method, path, body) {
  assert.equal(`${seen.method} ${seen.path}`, `${method} ${path}`);
  assert.equal(seen.headers['x-api-key'], KEY);
  assert.equal(seen.headers['user-agent'], 'ShegerPay-JS/2.4.0');
  if (body === undefined) return assert.equal(seen.bytes.length, 0);
  assert.match(seen.headers['content-type'], /^application\/json/);
  assert.deepEqual(JSON.parse(seen.bytes), body);
}

/** The fields of a multipart request. */
const formOf = () =>
  new Response(seen.bytes, { headers: { 'Content-Type': seen.headers['content-type'] } }).formData();

const CONFIRMED = {
  valid: true, status: 'verified', mode: 'live', provider: 'cbe', transaction_id: 'FT26062K7WMY', amount: 500,
  sender: 'A**** K*****', receiver: 'Selam Coffee PLC', reference_id: 'VRF-7K2M9Q-62K7WM', receipt_url: 'https://...', saved: true,
};

// ---------- signatures ----------

const SECRET = 'whsec_test_secret_for_sdk_checks';
const BODY = '{"event":"payment.verified","id":"9f2c4b7a1e3d5c80","timestamp":"2026-12-29T10:30:00Z","data":{"provider":"cbe","external_id":"FT26062K7WMY","amount":500,"status":"verified","mode":"live"}}';
const OLD = 'sha256=998ed8d9cf3266477260c365c89baa4dec453391e91f61387d201f3035881c39';
const T = 1798540200;
const V2 = `t=${T},v1=edce8f90c63e8541eff141bd109eeb5a8dd13a1b0e9645218f9f3f927e59a365`;
const BACK = { status: 'paid', short_code: 'q7Hs2mPz9LkT4vXa', transaction_id: 'DHQ56AE0I7', amount_paid: '1500.0', currency: 'ETB' };
const BACK_SIGNATURE = '2289e0429d45940649024eca5e5bc71db7950a541418ba560f5ffbc64bf140fb';
const sign = (t, body = BODY) => `t=${t},v1=${createHmac('sha256', SECRET).update(`${t}.${body}`).digest('hex')}`;
const now = () => Math.floor(Date.now() / 1000);

for (const [kind, sdk] of [['ESM', esm], ['CJS', cjs]]) {
  test(`${kind}: the old webhook header`, async () => {
    assert.equal(await sdk.verifyWebhookSignature(BODY, OLD, SECRET), true);
    assert.equal(await sdk.verifyWebhookSignature(BODY.replace('500', '501'), OLD, SECRET), false);
    assert.equal(await sdk.verifyWebhookSignature(BODY, OLD, 'whsec_another'), false);
  });

  test(`${kind}: the V2 webhook header`, async (t) => {
    assert.equal(await sdk.verifyWebhookSignature(BODY, sign(now()), SECRET), true);
    assert.equal(await sdk.verifyWebhookSignature(BODY + ' ', sign(now()), SECRET), false);
    assert.equal(await sdk.verifyWebhookSignature(BODY, sign(now() - 310), SECRET), false);
    assert.equal(await sdk.verifyWebhookSignature(BODY, sign(now() + 310), SECRET), false);

    // The shared value: right at its own time, too old 5 minutes later.
    t.mock.timers.enable({ apis: ['Date'], now: T * 1000 });
    assert.equal(await sdk.verifyWebhookSignature(BODY, V2, SECRET), true);
    t.mock.timers.setTime((T + 301) * 1000);
    assert.equal(await sdk.verifyWebhookSignature(BODY, V2, SECRET), false);
  });

  test(`${kind}: the return address of a payment link`, async () => {
    assert.equal(await sdk.verifyRedirectSignature(BACK, BACK_SIGNATURE, SECRET), true);
    assert.equal(await sdk.verifyRedirectSignature({ ...BACK, amount_paid: '1.0' }, BACK_SIGNATURE, SECRET), false);
    const camel = { status: 'paid', shortCode: BACK.short_code, transactionId: BACK.transaction_id, amountPaid: '1500.0', currency: 'ETB' };
    assert.equal(await sdk.verifyRedirectSignature(camel, BACK_SIGNATURE, SECRET), true);
  });
}

test('the shared V2 value is refused today', { skip: Math.abs(now() - T) <= 300 }, async () => {
  assert.equal(await verifyWebhookSignature(BODY, V2, SECRET), false);
});

test('the body can be bytes', async () => {
  const amharic = '{"title":"ቡና"}';
  assert.equal(await verifyWebhookSignature(Buffer.from(BODY), OLD, SECRET), true);
  assert.equal(await verifyWebhookSignature(new TextEncoder().encode(amharic), sign(now(), amharic), SECRET), true);
});

test('an empty or broken signature answers false', async () => {
  const broken = ['', undefined, null, 5, [OLD], 'sha256=', 'sha256=zz', 'nonsense', 't=,v1=', `t=${now()}`, `t=abc,v1=${'0'.repeat(64)}`, `t=${now()},v1=ab`];
  for (const bad of broken) {
    assert.equal(await verifyWebhookSignature(BODY, bad, SECRET), false, String(bad));
    assert.equal(await verifyRedirectSignature(BACK, bad, SECRET), false, String(bad));
  }
  assert.equal(await verifyWebhookSignature(BODY, OLD, ''), false);
  assert.equal(await verifyWebhookSignature(undefined, OLD, SECRET), false);
  assert.equal(await verifyRedirectSignature(undefined, BACK_SIGNATURE, SECRET), false);
});

test('signatures work without a global crypto, as in Node.js 18', () => {
  const run = (type, load) => execFileSync(process.execPath, [`--input-type=${type}`, '-e',
    `delete globalThis.crypto; ${load}.then((sdk) => sdk.verifyWebhookSignature(${JSON.stringify(BODY)}, '${OLD}', '${SECRET}')).then((ok) => console.log(typeof globalThis.crypto, ok))`,
  ], { cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8' }).trim();
  assert.equal(run('module', `import('${new URL('../dist/esm/shegerpay.js', import.meta.url)}')`), 'undefined true');
  assert.equal(run('commonjs', `Promise.resolve(require('../dist/cjs/shegerpay.js'))`), 'undefined true');
});

// ---------- the client ----------

test('the key alone, with settings, or as one object', async () => {
  for (const Client of [ShegerPay, esm.ShegerPay, cjs.default, cjs.ShegerPay]) {
    assert.equal(new Client(KEY).mode, 'test');
    assert.equal(new Client({ apiKey: 'sk_live_example' }).mode, 'live');
  }
  for (const client of [new ShegerPay({ apiKey: KEY, baseUrl: base }), new ShegerPay(KEY, { baseUrl: `${base}/api/v1/` })]) {
    await client.getProviders();
    arrived('GET', '/api/v1/providers');
  }
  assert.throws(() => new ShegerPay(undefined), AuthenticationError);
  assert.throws(() => new ShegerPay('wrong'), AuthenticationError);
});

// ---------- receipts ----------

test('verify', async () => {
  answer = { body: CONFIRMED };
  const result = await shegerpay.verify({ provider: 'cbe', transactionId: 'FT26062K7WMY', amount: 500 });
  arrived('POST', '/api/v1/verify', { provider: 'cbe', transaction_id: 'FT26062K7WMY', amount: 500 });
  assert.equal(result.valid, true);
  assert.equal(result.verified, true);
  assert.equal(result.transactionId, 'FT26062K7WMY');
  assert.equal(result.referenceId, 'VRF-7K2M9Q-62K7WM');
  assert.equal(result.payer, 'A**** K*****');
  assert.equal(result.transaction_id, 'FT26062K7WMY'); // the server's own names still work
  assert.deepEqual(result.raw, CONFIRMED);
});

test('verify with every option', async () => {
  await shegerpay.verify({
    provider: 'cbebirr', transactionId: 'DHQ56AE0I7', amount: 500, senderAccount: '1000', phoneNumber: '+251900000000',
    expectedSenderName: 'Abebe Kebede', merchantName: 'Selam Coffee PLC', lookupOnly: true,
  });
  arrived('POST', '/api/v1/verify', {
    provider: 'cbebirr', transaction_id: 'DHQ56AE0I7', amount: 500, sender_account: '1000', phone_number: '+251900000000',
    expected_sender_name: 'Abebe Kebede', merchant_name: 'Selam Coffee PLC', lookup_only: true,
  });
});

test('verify needs a bank, except for a BOA link', async () => {
  await assert.rejects(shegerpay.verify({ transactionId: 'FT26062K7WMY' }), ValidationError);
  assert.equal(seen, undefined);
  const link = 'https://cs.bankofabyssinia.com/slip/?trx=FT26062K7WMY';
  await shegerpay.verify({ transactionId: link, amount: 500 });
  arrived('POST', '/api/v1/verify', { provider: 'boa', transaction_id: link, amount: 500 });
});

test('a refused receipt is a result, not an error', async () => {
  answer = { body: { valid: false, status: 'failed', reason: 'Paid to another account', wrong_account: true, error_code: 'X', sender_name_match: null } };
  const result = await shegerpay.verify({ provider: 'cbe', transactionId: 'FT26062K7WMY', amount: 500 });
  assert.equal(result.valid, false);
  assert.equal(result.verified, false);
  assert.equal(result.reason, 'Paid to another account');
  assert.equal(result.wrongAccount, true);
  assert.equal(result.errorCode, 'X');
  assert.equal(result.senderNameMatch, null);

  answer = { body: { valid: false, status: 'error', message: 'Not found' } };
  assert.equal((await shegerpay.verify({ provider: 'cbe', transactionId: 'FT26062K7WMY' })).reason, 'Not found');
});

test('quickVerify and the waiting job', async () => {
  answer = { status: 202, body: { valid: false, status: 'processing', verification_job_id: 'job_1' } };
  const waiting = await shegerpay.quickVerify('DHQ56AE0I7', 500, { expectedProvider: 'telebirr', senderAccount: '1000', expectedSenderName: 'Abebe' });
  arrived('POST', '/api/v1/quick-verify', {
    transaction_id: 'DHQ56AE0I7', amount: 500, expected_provider: 'telebirr', sender_account: '1000', expected_sender_name: 'Abebe',
  });
  assert.equal(waiting.valid, false);
  assert.equal(waiting.verificationJobId, 'job_1');

  answer = { body: { id: 'job_1', status: 'completed', attempt: 2, max_attempts: 5, final_result: CONFIRMED } };
  const job = await shegerpay.getVerificationJob('job_1');
  arrived('GET', '/api/v1/verify/jobs/job_1');
  assert.equal(job.maxAttempts, 5);
  assert.equal(job.finalResult.valid, true);
  assert.equal(job.finalResult.transactionId, 'FT26062K7WMY');

  answer = { body: { id: 'job_1', status: 'processing', final_result: null } };
  assert.equal((await shegerpay.getVerificationJob('job_1')).finalResult, null);
});

test('verifyImage takes a path, bytes or a Blob', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const folder = mkdtempSync(join(tmpdir(), 'shegerpay-'));
  const path = join(folder, 'receipt.png');
  writeFileSync(path, png);
  try {
    for (const [screenshot, name] of [
      [path, 'receipt.png'],
      [png, 'receipt'],
      [new Uint8Array(png).buffer, 'receipt'],
      [new Blob([png]), 'receipt'],
      [new Blob([png], { type: 'image/png' }), 'receipt'],
    ]) {
      answer = { body: CONFIRMED };
      const result = await shegerpay.verifyImage({ screenshot, provider: 'cbe', amount: 500, senderAccount: '1000', expectedSenderName: 'Abebe', merchantName: 'Selam Coffee PLC' });
      assert.equal(`${seen.method} ${seen.path}`, 'POST /api/v1/verify-image');
      assert.equal(seen.headers['x-api-key'], KEY);
      assert.match(seen.headers['content-type'], /^multipart\/form-data; boundary=/);
      const { screenshot: file, ...fields } = Object.fromEntries(await formOf());
      assert.deepEqual(fields, { provider: 'cbe', amount: '500', sender_account: '1000', expected_sender_name: 'Abebe', merchant_name: 'Selam Coffee PLC' });
      assert.equal(file.name, name);
      assert.equal(file.type, 'image/png');
      assert.deepEqual(Buffer.from(await file.arrayBuffer()), png);
      assert.equal(result.valid, true);
    }
    await assert.rejects(shegerpay.verifyImage({ screenshot: join(folder, 'missing.png') }), ValidationError);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('getProviders gives the answer as it comes', async () => {
  answer = { body: { providers: [{ id: 'cbe', name: 'Commercial Bank of Ethiopia' }] } };
  assert.deepEqual(await shegerpay.getProviders(), answer.body);
  arrived('GET', '/api/v1/providers');
});

test('transactions', async () => {
  answer = { body: [] };
  await shegerpay.getHistory({ limit: 10 });
  arrived('GET', '/api/v1/transactions/history');
  assert.deepEqual(seen.query, { limit: '10' });
  await shegerpay.listTransactions({ limit: 10, status: undefined, mode: 'live' });
  assert.deepEqual(seen.query, { limit: '10', mode: 'live' });
});

// ---------- payment links ----------

const LINK = { id: 'link-1', short_code: 'q7Hs2mPz9LkT4vXa', payment_url: 'https://pay.shegerpay.com/q7Hs2mPz9LkT4vXa', qr_code_base64: 'iVBO', status: 'active' };

test('createPaymentLink', async () => {
  answer = { body: { ...LINK, webhook_secret: 'secret' } };
  const link = await shegerpay.createPaymentLink({ title: 'Order 42', amount: 1500, linkType: 'reusable', selectedAccountIds: ['a'], redirectUrl: 'https://example.com/thanks', requirePayerPhone: true });
  assert.equal(seen.path, '/api/v1/payment-links/');
  const sent = JSON.parse(seen.bytes);
  assert.equal(sent.title, 'Order 42');
  assert.equal(sent.amount, 1500);
  assert.equal(sent.currency, 'ETB');
  assert.equal(sent.link_type, 'reusable');
  assert.deepEqual(sent.selected_account_ids, ['a']);
  assert.equal(sent.redirect_url, 'https://example.com/thanks');
  assert.equal(sent.require_payer_phone, true);
  // Left out, nothing is sent, so the link never ends (the docs' rule).
  assert.equal('expires_in_hours' in sent, false);
  assert.equal(link.url, LINK.payment_url);
  assert.equal(link.paymentUrl, LINK.payment_url);
  assert.equal(link.shortCode, LINK.short_code);
  assert.equal(link.qrCode, 'data:image/png;base64,iVBO');
  assert.equal(link.webhookSecret, 'secret');

  await shegerpay.createPaymentLink({ title: 'Gift', amountMode: 'customer_decides', expiresInHours: null });
  assert.equal('expires_in_hours' in JSON.parse(seen.bytes), false);
  await shegerpay.createPaymentLink({ title: 'Today only', amount: 500, expiresInHours: 24 });
  assert.equal(JSON.parse(seen.bytes).expires_in_hours, 24);
  await assert.rejects(shegerpay.createPaymentLink({ title: 'Order 42' }), ValidationError);
});

test('read, list and delete payment links', async () => {
  answer = { body: { links: [LINK], total: 1 } };
  assert.equal((await shegerpay.listPaymentLinks())[0].url, LINK.payment_url);
  arrived('GET', '/api/v1/payment-links/');
  await shegerpay.listPaymentLinks({ includeArchived: true });
  assert.deepEqual(seen.query, { include_archived: 'true' });

  answer = { body: LINK };
  assert.equal((await shegerpay.getPaymentLink(LINK.short_code)).shortCode, LINK.short_code);
  arrived('GET', `/api/v1/payment-links/${LINK.short_code}`);

  answer = { body: { status: 'paid', short_code: LINK.short_code } };
  assert.equal((await shegerpay.getPaymentLinkStatus(LINK.short_code)).status, 'paid');
  arrived('GET', `/api/v1/payment-links/${LINK.short_code}/status`);
  await shegerpay.getPaymentLinkStatus(LINK.short_code, 'order-1');
  arrived('GET', `/api/v1/payment-links/${LINK.short_code}/orders/order-1/status`);
  assert.deepEqual(seen.query, {});
  await shegerpay.getPaymentLinkOrderStatus(LINK.short_code, 'order-1');
  arrived('GET', `/api/v1/payment-links/${LINK.short_code}/orders/order-1/status`);

  answer = { body: { status: 'success', message: 'Payment link deleted' } };
  assert.equal((await shegerpay.deletePaymentLink('link-1')).success, true);
  arrived('DELETE', '/api/v1/payment-links/link-1');
});

test('send and check a receipt for a payment link', async () => {
  await shegerpay.submitPaymentLink({ shortCode: LINK.short_code, paymentMethod: 'telebirr', transactionId: 'DHQ56AE0I7', customerName: 'Abebe Kebede', customerPhone: '+251900000000' });
  arrived('POST', `/api/v1/payment-links/${LINK.short_code}/submit`, {
    provider: 'telebirr', transaction_id: 'DHQ56AE0I7', payer_name: 'Abebe Kebede', payer_phone: '+251900000000',
  });
  await shegerpay.verifyPaymentLink(LINK.short_code, 'DHQ56AE0I7', { provider: 'telebirr', amount: 1500 });
  arrived('POST', `/api/v1/payment-links/${LINK.short_code}/verify`);
  assert.deepEqual(seen.query, { provider: 'telebirr', transaction_id: 'DHQ56AE0I7', amount: '1500' });
  await assert.rejects(shegerpay.verifyPaymentLink(LINK.short_code, 'DHQ56AE0I7'), ValidationError);
});

// ---------- webhooks ----------

test('webhooks', async () => {
  answer = { body: { id: 'hook-1', url: 'https://example.com/hook', events: ['*'], secret: 'whsec_new' } };
  assert.equal((await shegerpay.createWebhook({ url: 'https://example.com/hook', events: ['*'] })).secret, 'whsec_new');
  arrived('POST', '/api/v1/webhooks', { url: 'https://example.com/hook', events: ['*'] });
  assert.equal((await shegerpay.rotateWebhookSecret('hook-1')).secret, 'whsec_new');
  arrived('POST', '/api/v1/webhooks/hook-1/rotate-secret');

  answer = { body: [] };
  assert.deepEqual(await shegerpay.listWebhooks(), []);
  arrived('GET', '/api/v1/webhooks');

  answer = { body: { success: true, status: 'queued' } };
  assert.equal((await shegerpay.testWebhook('hook-1', 'link.paid')).status, 'queued');
  arrived('POST', '/api/v1/webhooks/test');
  assert.deepEqual(seen.query, { webhook_id: 'hook-1', event_type: 'link.paid' });

  answer = { body: { status: 'success' } };
  assert.equal((await shegerpay.deleteWebhook('hook-1')).success, true);
  arrived('DELETE', '/api/v1/webhooks/hook-1');
});

// ---------- crypto ----------

test('crypto answers can be read in both spellings', async () => {
  answer = { body: { rates: { BTC: 1, USDT: 1 }, base_currency: 'USD' } };
  const prices = await shegerpay.getCryptoPrices();
  assert.equal(prices.BTC, 1);
  assert.equal(prices.rates.BTC, 1);

  answer = { body: { reference_id: 'ref-1', payment_amount: '50.01', qr_code: 'data:' } };
  const payment = await shegerpay.createCryptoPayment({ amountUsd: 50, currency: 'USDT', walletAddress: 'T-wallet' });
  arrived('POST', '/api/v1/crypto/generate-intent', { amount_usd: 50, currency: 'USDT', wallet_address: 'T-wallet', chain: 'TRON' });
  assert.equal(payment.referenceId, 'ref-1');

  answer = { body: { status: 'verified', verified: true } };
  assert.equal((await shegerpay.verifyCryptoPayment(payment.referenceId)).valid, true);
});

// ---------- errors ----------

const check = () => shegerpay.verify({ provider: 'cbe', transactionId: 'FT26062K7WMY', amount: 500 });

test('every answer that is not 2xx is an error', async () => {
  for (const status of [400, 401, 402, 403, 404, 409, 410, 413, 422, 429, 500, 503]) {
    answer = { status, body: { error: true, error_code: 'CODE_1', message: 'Words', suggestion: 'Try this' } };
    await assert.rejects(check(), (error) => {
      assert.ok(error instanceof ShegerPayError);
      assert.equal(error.statusCode, status);
      assert.equal(error.errorCode, 'CODE_1');
      assert.equal(error.message, 'Words');
      assert.equal(error.suggestion, 'Try this');
      assert.equal(error.details.error_code, 'CODE_1');
      assert.equal(error instanceof AuthenticationError, status === 401);
      assert.equal(error instanceof ValidationError, status === 400 || status === 422);
      return true;
    });
  }
});

test('the other shapes of an error', async () => {
  answer = { status: 429, headers: { 'Retry-After': '30' }, body: { error: 'rate_limit_exceeded', message: 'Too many requests.' } };
  await assert.rejects(check(), { statusCode: 429, errorCode: 'rate_limit_exceeded', message: 'Too many requests.', retryAfter: 30 });
  answer = { status: 404, body: { detail: 'Not found here' } };
  await assert.rejects(check(), { statusCode: 404, message: 'Not found here' });
  answer = { status: 403, body: { detail: { error: 'insufficient_scope' } } };
  await assert.rejects(check(), { statusCode: 403, errorCode: 'insufficient_scope' });
  answer = { status: 502, body: '<html>' };
  await assert.rejects(check(), { statusCode: 502, message: 'Server error' });
  answer = { status: 200, body: '<html>' };
  await assert.rejects(check(), ShegerPayError);
});

test('a request that takes too long stops, also in the middle of the answer', async () => {
  answer = { slow: true };
  shegerpay = new ShegerPay(KEY, { baseUrl: base, timeout: 100 });
  await assert.rejects(check(), { name: 'ShegerPayError', statusCode: 408, message: 'Request timed out' });
});

test('a server that is not there', async () => {
  shegerpay = new ShegerPay(KEY, { baseUrl: 'http://127.0.0.1:1' });
  await assert.rejects(check(), ShegerPayError);
});
