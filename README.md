# ShegerPay for JavaScript and TypeScript

<p align="center"><img src="https://raw.githubusercontent.com/shegerpay/sdk-js/main/logo.png" alt="ShegerPay" width="160" /></p>

Check Ethiopian bank and Telebirr receipts from your own server: we ask the bank and tell you if the money really came.

Version 2.4.0. Full docs: https://shegerpay.com/docs

## Install

```bash
npm install @shegerpay/sdk
```

It needs Node.js 18 or newer and has no other packages in it. The types are included.

Your API key opens your shop's data. Keep it on your server. Never put it in a web page or a mobile app.

## Check a receipt

```ts
import ShegerPay from '@shegerpay/sdk';

const shegerpay = new ShegerPay(process.env.SHEGERPAY_KEY);

const result = await shegerpay.verify({
  provider: 'cbe',
  transactionId: 'FT26062K7WMY',
  amount: 500,
});

if (result.valid) {
  console.log('The money came. Deliver.', result.referenceId);
} else {
  console.log('Do not deliver.', result.status, result.reason);
}
```

Always send the `amount`. Without it, a smaller payment also passes.

With `require`, write `const { ShegerPay } = require('@shegerpay/sdk');`.

## Read the answer

Look at `valid` first. A refused receipt is a normal answer with `valid: false`, not an error.

| `status` | What it means |
|---|---|
| `verified` | The money came. Deliver. |
| `failed` | Do not deliver. `reason` says why in words, and `wrongAccount` is true when it was paid to somebody else. |
| `already_verified` | This receipt was used before. Do not deliver a second time. |
| `service_unavailable` | The bank did not answer. The receipt can still be good: keep the order waiting and ask again. |
| `pending_email_verification`, `pending`, `processing` | Still waiting. Ask again later. |

With any other status, do not deliver: read `reason`.

Also there: `provider`, `transactionId`, `amount`, `sender`, `receiver`, `mode`, `errorCode` and `receiptUrl`. Save `referenceId` with the order: with it we can find the check. `raw` is the answer exactly as our server sent it.

To only look at a receipt, add `lookupOnly: true`. Nothing is saved, and the receipt can still be used later.

## With a picture

```ts
const fromPicture = await shegerpay.verifyImage({
  screenshot: 'receipt.jpg',
  amount: 500,
});

console.log(fromPicture.valid, fromPicture.provider);
```

`screenshot` is a file path, the bytes (a `Buffer`), or a `Blob` or `File`, up to 12 MB. We find the bank and the number in the picture. You can also send `provider`.

## When you do not know the bank

```ts
const quick = await shegerpay.quickVerify('FT26062K7WMY', 500);

if (quick.verificationJobId) {
  // The check takes long. Ask for it later, or wait for the webhook.
  const job = await shegerpay.getVerificationJob(quick.verificationJobId);
  console.log(job.status, job.finalResult?.valid);
}
```

For a Telebirr number, say so. We do not try Telebirr by ourselves:

```ts
const telebirr = await shegerpay.quickVerify('DHQ56AE0I7', 500, { expectedProvider: 'telebirr' });
```

## Who paid?

Send `expectedSenderName` to refuse a receipt that another person paid. A first name is enough: "Abebe" fits "Abebe Kebede".

```ts
const checked = await shegerpay.verify({
  provider: 'telebirr',
  transactionId: 'DHQ56AE0I7',
  amount: 500,
  expectedSenderName: 'Abebe Kebede',
});

console.log(checked.valid, checked.senderNameMatch);
```

`senderNameMatch` is `null` when the bank gives no name. Then the check still passes. A receipt refused for its name is not used up.

## Payment links

The customer opens the link, pays with their own bank app and sends the receipt on the same page. The money goes straight to you.

```ts
const link = await shegerpay.createPaymentLink({
  title: 'Order 42',
  amount: 1500,
  redirectUrl: 'https://example.com/thanks',
});

console.log(link.paymentUrl); // send this to the customer

const { status } = await shegerpay.getPaymentLinkStatus(link.shortCode);
console.log(status === 'paid' ? 'Paid' : 'Not paid yet');
```

- A link never ends unless you set `expiresInHours`. Before 2.4.0 this SDK ended links after 24 hours by default: pass `expiresInHours: 24` to keep that.
- The status is `active`, `pending`, `paid`, `failed` or `review`.
- A link works for one payment. For many payments, send `linkType: 'reusable'`. Such a link stays `active`: use `getPaymentLinkStatus(shortCode, orderId)` for one order. There `paid`, `completed` and `verified` all mean paid.
- `listPaymentLinks()` gives your newest 50, and `getPaymentLink(shortCode)` reads one.
- `deletePaymentLink(link.id)` takes the link's `id`, not its short code.

When the customer comes back to your `redirectUrl`, check that nobody changed the address. The secret is `link.webhookSecret`. You get it only when you make the link, so save it.

```ts
import { verifyRedirectSignature } from '@shegerpay/sdk';

async function cameBackPaid(address: string, linkSecret: string) {
  const query = Object.fromEntries(new URL(address).searchParams);
  return await verifyRedirectSignature(query, query.signature, linkSecret) && query.status === 'paid';
}
```

Before you deliver, also ask for the status or wait for the webhook.

## Webhooks

We send a message to your server when something happens. The key needs the webhook right: choose it under "More options" when you make the key.

```ts
const webhook = await shegerpay.createWebhook({
  url: 'https://example.com/webhooks/shegerpay',
  events: ['payment.verified', 'link.paid'], // or ['*'] for all
});

console.log(webhook.secret); // shown only this one time: save it

await shegerpay.testWebhook(webhook.id, 'payment.verified');
```

Anyone can write to your address, so check the signature. Use the body exactly as it came, before you turn it into JSON:

```ts
import { createServer } from 'node:http';
import { verifyWebhookSignature } from '@shegerpay/sdk';

const seen = new Set<string>(); // use your database here

const server = createServer(async (req, res) => {
  const parts: Buffer[] = [];
  for await (const part of req) parts.push(part);
  const rawBody = Buffer.concat(parts);

  const ours = await verifyWebhookSignature(
    rawBody,
    req.headers['x-shegerpay-signature-v2'],
    process.env.SHEGERPAY_WEBHOOK_SECRET!,
  );
  if (!ours) return res.writeHead(400).end();

  const message = JSON.parse(rawBody.toString());
  res.writeHead(200).end(); // answer within 10 seconds, do slow work after

  if (seen.has(message.id)) return; // the same message can come twice
  seen.add(message.id);
  console.log(message.event, message.data);
});

server.listen(3000);
```

In Express, use `express.raw({ type: 'application/json' })` on this address and give `req.body` to `verifyWebhookSignature`.

A message older than 5 minutes is refused. `listWebhooks()`, `deleteWebhook(id)` and `rotateWebhookSecret(id)` do the rest. After a rotation the old secret stops at once.

## Errors

When we could not even start the check, you get an error:

```ts
import { AuthenticationError, ShegerPayError } from '@shegerpay/sdk';

try {
  await shegerpay.verify({ provider: 'cbe', transactionId: 'FT26062K7WMY', amount: 500 });
} catch (error) {
  if (error instanceof AuthenticationError) {
    console.log('The key is missing, wrong or removed.');
  } else if (error instanceof ShegerPayError && error.statusCode === 429) {
    console.log(`Too many requests. Wait ${error.retryAfter} seconds.`);
  } else if (error instanceof ShegerPayError) {
    console.log(error.statusCode, error.errorCode, error.message);
  } else {
    throw error;
  }
}
```

| `statusCode` | What it means |
|---|---|
| 400, 422 | Something is missing or has the wrong form (`ValidationError`). |
| 401 | The key is missing, wrong or removed (`AuthenticationError`). |
| 402 | Your plan has no checks or links left. |
| 403 | This key may not do this, or not from this server. |
| 408 | No answer in time. |
| 413 | The picture is bigger than 12 MB. |
| 429 | Too many requests. Wait `retryAfter` seconds. |
| 503 | We cannot do this right now. Try again. |

Use `statusCode` and `errorCode` in your code, not the words. The words can change. `error.details` is the whole answer.

A request stops by itself after 60 seconds. To change that, give the time in milliseconds:

```ts
const patient = new ShegerPay(process.env.SHEGERPAY_KEY, { timeout: 90000 });
```

## Test keys

A key that starts with `sk_test_` never asks a bank and uses up no checks. The number decides what `verify` answers:

| Number | Answer |
|---|---|
| `ABC123`, or any other | Confirmed. |
| `FAIL123`, with FAIL in it | Refused. |
| `PENDING123`, with PENDING in it | Waiting. |

Before you go live, add your bank accounts in the dashboard. Only then do we look if the money came to you, and not to someone else.

## What each bank needs

What to send as `transactionId`:

| Bank | `provider` | Send |
|---|---|---|
| CBE | `cbe` | The number (`FT...`) or the receipt link from the SMS. For the number alone, first add your CBE account in the dashboard. |
| Telebirr | `telebirr` | The transaction number, 8 to 12 letters and numbers. |
| Bank of Abyssinia | `boa` | The number (`FT...`) or the receipt link. Also `senderAccount`, the payer's account number, always. |
| Awash Bank | `awash` | The whole receipt link from the SMS. The number alone is refused. |
| CBE Birr | `cbebirr` | The receipt link, or the number. Also `phoneNumber` of the payer when you send only the number. |
| eBirr Kaafi | `ebirr_kaafi` | The whole receipt link from the SMS. The number alone is refused. |
| eBirr Coop | `ebirr_coop` | The whole receipt link from the SMS. The number alone is refused. |

`(await shegerpay.getProviders()).providers` is the list from our server.

## Help

- Docs: https://shegerpay.com/docs
- Email: support@shegerpay.com
- Telegram: https://t.me/shegerpay_0

MIT license.
