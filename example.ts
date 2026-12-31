/**
 * ShegerPay for TypeScript: the main requests, one after the other.
 *
 * npm install @shegerpay/sdk
 * Set SHEGERPAY_KEY to a test key (sk_test_...). Then no bank is asked.
 * Example 5 needs a key with the webhook right.
 */

import ShegerPay, { ShegerPayError, verifyWebhookSignature } from '@shegerpay/sdk';

const shegerpay = new ShegerPay(process.env.SHEGERPAY_KEY);

// 1. Check a receipt. Always send the amount: without it, a smaller payment also passes.
const result = await shegerpay.verify({
  provider: 'cbe',
  transactionId: 'FT26062K7WMY',
  amount: 500,
});
console.log(result.valid ? 'Deliver' : `Do not deliver: ${result.reason}`, result.referenceId);

// 2. Refuse a receipt that another person paid.
const checked = await shegerpay.verify({
  provider: 'telebirr',
  transactionId: 'DHQ56AE0I7',
  amount: 500,
  expectedSenderName: 'Abebe Kebede',
});
console.log(checked.valid, checked.senderNameMatch);

// 3. Check a picture. A file path, a Buffer or a Blob.
try {
  const fromPicture = await shegerpay.verifyImage({ screenshot: 'receipt.jpg', amount: 500 });
  console.log(fromPicture.valid, fromPicture.provider);
} catch (error) {
  if (!(error instanceof ShegerPayError)) throw error;
  console.log(error.statusCode, error.errorCode, error.message);
}

// 4. Make a payment link, ask if it is paid, list the links, delete it.
const link = await shegerpay.createPaymentLink({ title: 'Order 42', amount: 1500 });
console.log('Send this to the customer:', link.paymentUrl);

const { status } = await shegerpay.getPaymentLinkStatus(link.shortCode);
console.log(status);

for (const one of await shegerpay.listPaymentLinks()) {
  console.log(one.id, one.paymentUrl, one.status);
}
await shegerpay.deletePaymentLink(link.id);

// 5. Add a webhook, send a test message, remove it.
const webhook = await shegerpay.createWebhook({
  url: 'https://example.com/webhooks/shegerpay',
  events: ['payment.verified', 'link.paid'],
});
console.log('Save this secret, it is shown only once:', webhook.secret);
await shegerpay.testWebhook(webhook.id, 'payment.verified');
await shegerpay.deleteWebhook(webhook.id);

// 6. In your webhook handler: check the signature with the body exactly as it came.
export async function isFromShegerPay(rawBody: Buffer, headers: Record<string, string | string[] | undefined>) {
  return verifyWebhookSignature(rawBody, headers['x-shegerpay-signature-v2'], process.env.SHEGERPAY_WEBHOOK_SECRET!);
}

// 7. The banks, and your latest transactions.
for (const bank of (await shegerpay.getProviders()).providers) {
  console.log(bank.id, bank.name);
}
for (const one of await shegerpay.getHistory({ limit: 10 })) {
  console.log(one.transaction_id, one.amount, one.status);
}
