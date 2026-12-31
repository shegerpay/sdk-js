/**
 * ShegerPay TypeScript SDK
 * Official TypeScript/JavaScript SDK for ShegerPay Payment Verification Gateway
 *
 * @example
 * import ShegerPay from '@shegerpay/sdk';
 *
 * const client = new ShegerPay(process.env.SHEGERPAY_KEY);
 * const result = await client.verify({ provider: 'cbe', transactionId: 'FT26062K7WMY', amount: 500 });
 * if (result.valid) { ... }
 */

// ============================================
// Types & Interfaces
// ============================================

export interface ShegerPayConfig {
  apiKey: string;
  baseUrl?: string;
  /** Milliseconds before a request gives up. 60000 when you leave it out. */
  timeout?: number;
}

/** The bank codes. */
export type Provider = 'cbe' | 'telebirr' | 'boa' | 'awash' | 'cbebirr' | 'ebirr_kaafi' | 'ebirr_coop';

export interface VerifyParams {
  /** The receipt number or the receipt link. */
  transactionId: string;
  /** What the customer had to pay. Always send it: without it, a smaller payment also passes. */
  amount?: number;
  provider?: Provider;
  /** Your name exactly as the bank writes it. Leave it out when your account is added in the dashboard. */
  merchantName?: string;
  /** The payer's account number. BOA always needs it. */
  senderAccount?: string;
  /** The payer's phone. Needed for CBE Birr when you send only the number. */
  phoneNumber?: string;
  /** true only looks: nothing is saved, and the receipt can still be used later. */
  lookupOnly?: boolean;
  /** Opt-in: reject the payment if the receipt's sender name doesn't match. First name alone is enough ("Abebe" matches "Abebe Kebede"). */
  expectedSenderName?: string;
}

export interface QuickVerifyOptions {
  /** The bank, when you can guess it. Send telebirr for a Telebirr number. */
  expectedProvider?: Provider;
  senderAccount?: string;
  /** Opt-in: reject the payment if the receipt's sender name doesn't match. First name alone is enough. */
  expectedSenderName?: string;
}

export interface VerificationResult {
  verified: boolean;
  /** Look here first: true means the money came. */
  valid: boolean;
  status:
    | 'verified'
    | 'failed'
    | 'already_verified'
    | 'service_unavailable'
    | 'pending_email_verification'
    | 'pending'
    | 'processing'
    | 'invalid_input'
    | 'error'
    | (string & {});
  provider?: string;
  transactionId?: string;
  amount?: number;
  /** Who paid, partly hidden. The same as `sender`. */
  payer?: string;
  sender?: string;
  receiver?: string;
  /** Why the receipt was refused, in words. */
  reason?: string;
  /** true when the money went to somebody else's account. */
  wrongAccount?: boolean;
  /** Only there when expectedSenderName was sent: true, false, or null when the bank gave no name. */
  senderNameMatch?: boolean | null;
  /** The same as senderNameMatch. */
  sender_name_match?: boolean | null;
  mode: 'test' | 'live';
  requestId?: string;
  /** Save it with the order: with it we can find the check. */
  referenceId?: string;
  receiptUrl?: string;
  saved?: boolean;
  errorCode?: string;
  message?: string;
  suggestion?: string;
  /** From quickVerify, when the check still waits. Give it to getVerificationJob(). */
  verificationJobId?: string;
  /** The answer exactly as the server sent it. */
  readonly raw: Record<string, any>;
}

export interface VerificationJob {
  id: string;
  status: string;
  attempt: number;
  maxAttempts: number;
  nextRetryAt?: string | null;
  checkedProviders: string[];
  transactionId?: string;
  amount?: number;
  lastError?: string | null;
  /** How the check ended. null while it still waits. */
  finalResult: VerificationResult | null;
  createdAt?: string;
  updatedAt?: string;
  readonly raw: Record<string, any>;
}

export interface PaymentLinkParams {
  title: string;
  /** The price. Only a link with another amountMode than fixed can go without. */
  amount?: number;
  currency?: 'ETB' | 'USD';
  /** one_time (the usual) or reusable. */
  linkType?: 'one_time' | 'reusable';
  /** Which of your accounts to show. Leave it out to show all. */
  selectedAccountIds?: string[];
  requirePayerPhone?: boolean;
  requirePayerEmail?: boolean;
  requirePayerTelegram?: boolean;
  description?: string;
  amountMode?: 'fixed' | 'preset_options' | 'customer_decides' | 'minimum';
  amountOptions?: number[];
  minAmount?: number;
  maxAmount?: number;
  promoCodeIds?: string[];
  paymentMethodLayout?: 'list' | 'icon_grid' | 'two_column_grid' | 'compact_scroll';
  allowQuantity?: boolean;
  maxQuantity?: number;
  redirectUrl?: string;
  webhookUrl?: string;
  businessName?: string;
  merchantLogoUrl?: string;
  themeColor?: string;
  hideBranding?: boolean;
  /** @deprecated The server does not read it. Use selectedAccountIds. */
  enableCbe?: boolean;
  /** @deprecated The server does not read it. Use selectedAccountIds. */
  enableTelebirr?: boolean;
  /** @deprecated The server does not read it. Use selectedAccountIds. */
  enableCrypto?: boolean;
  /** Leave it out and the link never ends. (Before 2.4.0 this SDK sent 24 by default.) */
  expiresInHours?: number | null;
}

export interface PaymentLink {
  id: string;
  shortCode: string;
  /** The address to send to the customer. The same as `url`. */
  paymentUrl: string;
  url: string;
  /** A PNG as a data: address. */
  qrCode: string;
  title: string;
  amount: number;
  currency: string;
  status: 'active' | 'inactive' | 'expired' | 'pending' | 'paid' | 'failed' | 'review' | (string & {});
  /** Only in the answer of createPaymentLink. Needed for verifyRedirectSignature(). */
  webhookSecret?: string;
  /** The answer exactly as the server sent it. */
  readonly raw: Record<string, any>;
}

export interface PaymentLinkOrderStatus {
  status: string;
  order_id: string;
  checkout_session_id: string;
  short_code: string;
  amount: number;
  gross_amount?: number;
  discount_amount?: number;
  currency: string;
  provider?: string;
  promo_code?: string;
  transaction_id?: string;
  verified_at?: string;
  paid_at?: string;
  redirect_url?: string;
  signature?: string;
}

export interface PaymentLinkSubmissionParams {
  shortCode: string;
  /** The bank the customer used, for example telebirr. */
  paymentMethod: string;
  /** The receipt number or link. Send this or receiptImage. */
  transactionId?: string;
  /** The picture as base64. */
  receiptImage?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  /** The payer's phone, for a bank that needs it. */
  phoneNumber?: string;
  /** The payer's account number, for BOA. */
  senderAccount?: string;
}

export interface PromoCodeParams {
  code: string;
  discountType?: 'percent' | 'fixed';
  discountValue?: number;
  discountPercent?: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  maxUses?: number | null;
  maxUsesPerCustomer?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  active?: boolean;
  appliesToLinkIds?: string[] | null;
  allowedProviders?: string[] | null;
  metadata?: Record<string, any> | null;
}

export interface PromoCodeValidateParams {
  code: string;
  amount: number;
  linkId?: string;
  provider?: string;
  customerIdentifier?: string;
}

export interface PromoCodeRedeemParams extends PromoCodeValidateParams {
  transactionId: string;
  orderId?: string;
  idempotencyKey?: string;
}

export interface WebhookParams {
  url: string;
  events: string[];
  secret?: string;
}

export interface Webhook {
  id: string;
  url: string;
  events: string[];
  /** Only in the answer of createWebhook and rotateWebhookSecret. listWebhooks never has it. */
  secret: string;
  createdAt?: string;
  status?: string;
  lastDelivery?: string;
  lastStatus?: string | null;
  /** A test webhook hears test messages only. */
  mode?: 'live' | 'test';
}

export interface CryptoPaymentParams {
  amountUsd: number;
  currency: 'USDT' | 'BTC' | 'ETH' | 'TRX';
  walletAddress: string;
  chain?: 'TRON' | 'ETH' | 'BSC' | 'BTC';
}

/** @deprecated PayPal is not available; the API answers 404. */
export interface PayPalOrderParams {
  amount: number;
  currency?: string;
  description?: string;
}

/** @deprecated PayPal is not available; the API answers 404. */
export interface PayPalPayoutParams {
  amount: number;
  currency?: string;
  recipientEmail: string;
  note?: string;
}

export interface CryptoPayment {
  referenceId: string;
  paymentAmount: string;
  currency: string;
  walletAddress: string;
  qrCode: string;
  expiresAt: string;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  notifyOnPayment?: boolean;
  notifyOnSecurity?: boolean;
}

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  timestamp: string;
  services: Record<string, string>;
  providers: Record<string, string>;
  encryption: {
    atRest: string;
    inTransit: string;
    apiKeys: string;
  };
}

export interface ProviderStatus {
  overallStatus: 'operational' | 'partial_outage' | 'major_outage';
  providersOnline: string;
  updatedAt: string;
  providers: Array<{
    id: string;
    name: string;
    status: 'online' | 'offline';
    avgResponseMs: number;
    successRate: number;
    lastSuccess: string;
  }>;
}

// ============================================
// Error Classes
// ============================================

/** Every failed request. A refused receipt is not an error: that is a result with valid: false. */
export class ShegerPayError extends Error {
  /** The HTTP number. 408 when the request timed out. */
  statusCode: number;
  errorCode?: string;
  suggestion?: string;
  /** Seconds to wait, from the Retry-After header (HTTP 429). */
  retryAfter?: number;
  /** The whole answer of the server, when there was one. */
  details?: any;

  constructor(message: string, statusCode: number = 400, errorCode?: string, suggestion?: string) {
    super(message);
    this.name = 'ShegerPayError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.suggestion = suggestion;
  }
}

/** HTTP 401: the key is missing, wrong or removed. */
export class AuthenticationError extends ShegerPayError {
  constructor(message: string = 'Invalid API key', errorCode: string = 'AUTH_002', suggestion?: string) {
    super(message, 401, errorCode, suggestion);
    this.name = 'AuthenticationError';
  }
}

/** HTTP 400 or 422, or something missing before the request was sent. */
export class ValidationError extends ShegerPayError {
  constructor(message: string, statusCode: number = 400, errorCode: string = 'VAL_001', suggestion?: string) {
    super(message, statusCode, errorCode, suggestion);
    this.name = 'ValidationError';
  }
}

/** The right error for an answer that is not 2xx. */
function errorFrom(response: Response, text: string): ShegerPayError {
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  const detail = body?.detail;
  const info = detail && typeof detail === 'object' && !Array.isArray(detail) ? detail : body;
  const status = response.status;
  const message =
    [detail, info?.message, info?.error].find((m) => typeof m === 'string' && m) ||
    (status >= 500 ? 'Server error' : 'Request failed');
  const code = info?.error_code || (typeof info?.error === 'string' ? info.error : undefined);

  let error: ShegerPayError;
  if (status === 401) error = new AuthenticationError(message, code, info?.suggestion);
  else if (status === 400 || status === 422) error = new ValidationError(message, status, code, info?.suggestion);
  else error = new ShegerPayError(message, status, code || 'GEN_001', info?.suggestion);

  error.details = body ?? (text || undefined);
  const wait = Number(response.headers.get('Retry-After') || NaN);
  if (Number.isFinite(wait)) error.retryAfter = wait;
  return error;
}

// ============================================
// Reading answers
// ============================================

/** The server writes transaction_id, JavaScript reads transactionId. Both names work on the answer. */
function readable(answer: any): any {
  const raw = answer && typeof answer === 'object' ? answer : {};
  const out: Record<string, any> = { ...raw };
  for (const key of Object.keys(raw)) {
    const camel = key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
    if (!(camel in out)) out[camel] = raw[key];
  }
  // Not enumerable, so that logging or saving a result does not write everything twice.
  Object.defineProperty(out, 'raw', { value: raw, enumerable: false });
  return out;
}

function toResult(answer: any): VerificationResult {
  const out = readable(answer);
  const { valid, verified } = out;
  out.valid = (valid ?? verified) === true;
  out.verified = (verified ?? valid) === true;
  out.payer = out.payer ?? out.sender;
  // Some refusals only have a message.
  if (!out.valid) out.reason = out.reason ?? out.message;
  return out;
}

function toPaymentLink(answer: any): PaymentLink {
  const out = readable(answer);
  out.url = out.url ?? out.payment_url;
  const qr = out.qr_code_base64;
  if (!out.qrCode && qr) out.qrCode = qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`;
  return out;
}

/** Delete answers {status: "success"}. */
function toSuccess(answer: any): { success: boolean } {
  return { ...answer, success: answer?.success ?? (answer === undefined || answer.status === 'success') };
}

/** A module of Node.js. Browsers never get here, so bundlers must leave it alone. */
function nodeModule(name: string): Promise<any> {
  return import(/* webpackIgnore: true */ /* @vite-ignore */ name);
}

function pictureType(bytes: Uint8Array): string {
  const starts = (...head: number[]) => head.every((b, i) => bytes[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (starts(0xff, 0xd8)) return 'image/jpeg';
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'application/pdf';
  if (starts(0x52, 0x49, 0x46, 0x46)) return 'image/webp';
  return 'application/octet-stream';
}

// ============================================
// Main Client
// ============================================

export class ShegerPay {
  private apiKey: string;
  private baseUrl: string;
  private timeout: number;
  readonly mode: 'test' | 'live';

  /** Give the key alone, the key and settings, or one object with everything. */
  constructor(apiKey: string | ShegerPayConfig | undefined, config?: Partial<ShegerPayConfig>) {
    if (apiKey && typeof apiKey === 'object') {
      config = { ...apiKey, ...config };
      apiKey = config.apiKey;
    }
    if (!apiKey) {
      throw new AuthenticationError('API key is required');
    }

    if (!apiKey.startsWith('sk_test_') && !apiKey.startsWith('sk_live_')) {
      throw new AuthenticationError('Invalid API key format. Must start with sk_test_ or sk_live_');
    }

    this.apiKey = apiKey;
    // The paths below already have /api/v1, so an address that ends with it also works.
    this.baseUrl = (config?.baseUrl || 'https://api.shegerpay.com').replace(/\/+$/, '').replace(/\/api\/v1$/, '');
    this.timeout = config?.timeout || 60000;
    this.mode = apiKey.startsWith('sk_test_') ? 'test' : 'live';
  }

  // ============================================
  // Ethiopian Payment Verification
  // ============================================

  /**
   * Check a receipt by its number or link.
   */
  async verify(params: VerifyParams): Promise<VerificationResult> {
    const { transactionId, amount, provider } = params;

    if (!transactionId) throw new ValidationError('transactionId is required');

    const detectedProvider = provider || (
      transactionId.toLowerCase().includes('cs.bankofabyssinia.com/slip/?trx=')
        ? 'boa'
        : null
    );

    if (!detectedProvider) {
      throw new ValidationError('provider is required for ambiguous transaction references. Pass provider explicitly or use quickVerify().');
    }

    return toResult(await this.request('POST', '/api/v1/verify', {
      provider: detectedProvider,
      transaction_id: transactionId,
      amount,
      merchant_name: params.merchantName,
      sender_account: params.senderAccount,
      phone_number: params.phoneNumber,
      expected_sender_name: params.expectedSenderName,
      lookup_only: params.lookupOnly
    }));
  }

  /**
   * Check a receipt when you do not know the bank.
   *
   * `transactionId` is the receipt number, the link, or what a scanned QR code says.
   * When the check takes long, status is "processing" and there is a
   * verificationJobId for getVerificationJob().
   */
  async quickVerify(transactionId: string, amount: number, options: QuickVerifyOptions = {}): Promise<VerificationResult> {
    if (!transactionId) throw new ValidationError('transactionId is required');
    if (amount === undefined || amount === null) throw new ValidationError('amount is required');

    return toResult(await this.request('POST', '/api/v1/quick-verify', {
      transaction_id: transactionId,
      amount,
      expected_provider: options.expectedProvider,
      sender_account: options.senderAccount,
      expected_sender_name: options.expectedSenderName
    }));
  }

  /**
   * See how a waiting check ended. The id is the verificationJobId from quickVerify().
   */
  async getVerificationJob(jobId: string): Promise<VerificationJob> {
    if (!jobId) throw new ValidationError('jobId is required');
    const job = readable(await this.request('GET', `/api/v1/verify/jobs/${encodeURIComponent(jobId)}`));
    job.finalResult = job.final_result ? toResult(job.final_result) : null;
    return job;
  }

  /**
   * Check a receipt from a picture (up to 12 MB) or a PDF.
   *
   * We find the bank and the number in the picture. `screenshot` is a file
   * path (Node.js), the bytes, or a Blob or File.
   */
  async verifyImage(params: {
    screenshot: string | Uint8Array | ArrayBuffer | Blob | File;
    amount?: number;
    provider?: string;
    merchantName?: string;
    transactionId?: string;
    phoneNumber?: string;
    senderAccount?: string;
    /** Opt-in: reject if the receipt's sender name doesn't match. First name alone is enough. */
    expectedSenderName?: string;
  }): Promise<VerificationResult> {
    if (!params.screenshot) throw new ValidationError('screenshot is required');

    const form = new FormData();
    const file = await this.pictureFile(params.screenshot);
    form.append('screenshot', file.blob, file.name);
    if (params.amount !== undefined && params.amount !== null) form.append('amount', String(params.amount));
    if (params.provider) form.append('provider', params.provider);
    if (params.merchantName) form.append('merchant_name', params.merchantName);
    if (params.transactionId) form.append('transaction_id', params.transactionId);
    if (params.phoneNumber) form.append('phone_number', params.phoneNumber);
    if (params.senderAccount) form.append('sender_account', params.senderAccount);
    if (params.expectedSenderName) form.append('expected_sender_name', params.expectedSenderName);

    return toResult(await this.request('POST', '/api/v1/verify-image', form));
  }

  private async pictureFile(picture: string | Uint8Array | ArrayBuffer | Blob | File): Promise<{ blob: Blob; name: string }> {
    let name = 'receipt';
    let bytes: Uint8Array;
    if (typeof picture === 'string') {
      name = picture.split(/[\\/]/).pop() || name;
      try {
        bytes = await (await nodeModule('fs/promises')).readFile(picture);
      } catch (error: any) {
        throw new ValidationError(`Cannot read the picture: ${error.message}`);
      }
    } else if (picture instanceof Blob) {
      name = (picture as File).name || name;
      if (picture.type) return { blob: picture, name };
      bytes = new Uint8Array(await picture.arrayBuffer());
    } else {
      bytes = picture instanceof Uint8Array ? picture : new Uint8Array(picture);
    }
    return { blob: new Blob([bytes as any], { type: pictureType(bytes) }), name };
  }

  /**
   * List the banks, in `providers`. Each has an `id` for `provider`, a `name`, and more.
   */
  async getProviders(): Promise<{ providers: Record<string, any>[] }> {
    return this.request('GET', '/api/v1/providers');
  }

  /**
   * Your transactions, the newest first. `limit` is 1 to 1000, 50 when you leave it out.
   */
  async getHistory(params: { limit?: number; offset?: number } = {}): Promise<Record<string, any>[]> {
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.offset !== undefined) query.set('offset', String(params.offset));
    const qs = query.toString();
    return this.request<Record<string, any>[]>('GET', `/api/v1/transactions/history${qs ? `?${qs}` : ''}`);
  }

  // ============================================
  // Payment Links
  // ============================================

  /**
   * Create a payment link
   */
  async createPaymentLink(params: PaymentLinkParams): Promise<PaymentLink> {
    const { title, amount, currency, description, enableCbe, enableTelebirr, enableCrypto, expiresInHours } = params;

    if (!title) throw new ValidationError('title is required');
    if (!amount && (params.amountMode || 'fixed') === 'fixed') throw new ValidationError('amount is required');

    // Keep the slash at the end of the address: without it nothing is made.
    return toPaymentLink(await this.request('POST', '/api/v1/payment-links/', {
      title,
      amount,
      currency: currency || 'ETB',
      description,
      link_type: params.linkType,
      selected_account_ids: params.selectedAccountIds,
      require_payer_phone: params.requirePayerPhone,
      require_payer_email: params.requirePayerEmail,
      require_payer_telegram: params.requirePayerTelegram,
      amount_mode: params.amountMode,
      amount_options: params.amountOptions,
      min_amount: params.minAmount,
      max_amount: params.maxAmount,
      promo_code_ids: params.promoCodeIds,
      payment_method_layout: params.paymentMethodLayout,
      allow_quantity: params.allowQuantity,
      max_quantity: params.maxQuantity,
      redirect_url: params.redirectUrl,
      webhook_url: params.webhookUrl,
      business_name: params.businessName,
      merchant_logo_url: params.merchantLogoUrl,
      theme_color: params.themeColor,
      hide_branding: params.hideBranding,
      enable_cbe: enableCbe !== false,
      enable_telebirr: enableTelebirr !== false,
      enable_crypto: enableCrypto || false,
      // Left out, the link never ends, as the docs say.
      expires_in_hours: expiresInHours || undefined
    }));
  }

  // ============================================
  // Promo Codes
  // ============================================

  async createPromoCode(params: PromoCodeParams): Promise<Record<string, any>> {
    if (!params.code) throw new ValidationError('code is required');
    return this.request('POST', '/api/v1/promo-codes/', this.normalizePromoCodeParams(params));
  }

  async listPromoCodes(): Promise<Record<string, any>[]> {
    return this.request('GET', '/api/v1/promo-codes/');
  }

  async updatePromoCode(codeId: string, params: Partial<PromoCodeParams>): Promise<Record<string, any>> {
    if (!codeId) throw new ValidationError('codeId is required');
    return this.request('PATCH', `/api/v1/promo-codes/${codeId}`, this.normalizePromoCodeParams(params));
  }

  async deletePromoCode(codeId: string): Promise<void> {
    if (!codeId) throw new ValidationError('codeId is required');
    return this.request('DELETE', `/api/v1/promo-codes/${codeId}`);
  }

  async validatePromoCode(params: PromoCodeValidateParams): Promise<Record<string, any>> {
    if (!params.code) throw new ValidationError('code is required');
    if (!params.amount) throw new ValidationError('amount is required');
    return this.request('POST', '/api/v1/promo-codes/validate', {
      code: params.code,
      amount: params.amount,
      link_id: params.linkId,
      provider: params.provider,
      customer_identifier: params.customerIdentifier
    });
  }

  async redeemPromoCode(params: PromoCodeRedeemParams): Promise<Record<string, any>> {
    if (!params.transactionId) throw new ValidationError('transactionId is required');
    return this.request('POST', '/api/v1/promo-codes/redeem', {
      code: params.code,
      amount: params.amount,
      link_id: params.linkId,
      provider: params.provider,
      customer_identifier: params.customerIdentifier,
      transaction_id: params.transactionId,
      order_id: params.orderId,
      idempotency_key: params.idempotencyKey
    });
  }

  async applyPaymentLinkCoupon(shortCode: string, code: string, options: { amount?: number; quantity?: number; provider?: string; customerIdentifier?: string } = {}): Promise<Record<string, any>> {
    if (!shortCode) throw new ValidationError('shortCode is required');
    if (!code) throw new ValidationError('code is required');
    return this.request('POST', `/api/v1/payment-links/${shortCode}/apply-coupon`, {
      code,
      amount: options.amount,
      quantity: options.quantity || 1,
      provider: options.provider,
      customer_identifier: options.customerIdentifier
    });
  }

  /**
   * List your payment links, the newest 50.
   */
  async listPaymentLinks(options: { includeArchived?: boolean } = {}): Promise<PaymentLink[]> {
    const qs = options.includeArchived ? '?include_archived=true' : '';
    const response = await this.request<{ links?: any[] }>('GET', `/api/v1/payment-links/${qs}`);
    return (response?.links || []).map(toPaymentLink);
  }

  /**
   * Get public payment link details by short code.
   */
  async getPaymentLink(shortCode: string): Promise<PaymentLink> {
    if (!shortCode) throw new ValidationError('shortCode is required');
    return toPaymentLink(await this.request('GET', `/api/v1/payment-links/${encodeURIComponent(shortCode)}`));
  }

  /**
   * See if a payment link is paid: active, pending, paid, failed or review.
   *
   * A reusable link stays active. Give the order id to see one order of it:
   * then paid, completed and verified all mean that it is paid.
   */
  async getPaymentLinkStatus(shortCode: string, orderId?: string): Promise<Record<string, any>> {
    if (!shortCode) throw new ValidationError('shortCode is required');
    if (orderId) return this.getPaymentLinkOrderStatus(shortCode, orderId);
    return this.request('GET', `/api/v1/payment-links/${encodeURIComponent(shortCode)}/status`);
  }

  /**
   * Get the source-of-truth status for one checkout order.
   */
  async getPaymentLinkOrderStatus(shortCode: string, orderId: string): Promise<PaymentLinkOrderStatus> {
    if (!shortCode) throw new ValidationError('shortCode is required');
    if (!orderId) throw new ValidationError('orderId is required');
    return this.request('GET', `/api/v1/payment-links/${encodeURIComponent(shortCode)}/orders/${encodeURIComponent(orderId)}/status`);
  }

  /**
   * Submit customer payment proof for a payment link.
   */
  async submitPaymentLink(params: PaymentLinkSubmissionParams): Promise<Record<string, any>> {
    const { shortCode, paymentMethod, transactionId } = params;
    if (!shortCode) throw new ValidationError('shortCode is required');
    if (!paymentMethod) throw new ValidationError('paymentMethod is required');
    if (!transactionId && !params.receiptImage) throw new ValidationError('transactionId or receiptImage is required');

    return this.request('POST', `/api/v1/payment-links/${encodeURIComponent(shortCode)}/submit`, {
      provider: paymentMethod,
      transaction_id: transactionId,
      receipt_image: params.receiptImage,
      payer_name: params.customerName,
      payer_email: params.customerEmail,
      payer_phone: params.customerPhone,
      phone_number: params.phoneNumber,
      sender_account: params.senderAccount
    });
  }

  /**
   * Check a receipt for a payment link. The server needs the bank and the amount too.
   */
  async verifyPaymentLink(
    shortCode: string,
    transactionId: string,
    options: { provider?: Provider; amount?: number; phoneNumber?: string; senderAccount?: string } = {}
  ): Promise<VerificationResult> {
    if (!shortCode) throw new ValidationError('shortCode is required');
    if (!transactionId) throw new ValidationError('transactionId is required');
    if (!options.provider || options.amount === undefined) {
      throw new ValidationError('provider and amount are required: verifyPaymentLink(shortCode, transactionId, { provider, amount })');
    }
    // This request takes everything in the address, not in the body.
    const query = new URLSearchParams({
      provider: options.provider,
      transaction_id: transactionId,
      amount: String(options.amount)
    });
    if (options.phoneNumber) query.set('phone_number', options.phoneNumber);
    if (options.senderAccount) query.set('sender_account', options.senderAccount);
    return toResult(await this.request('POST', `/api/v1/payment-links/${encodeURIComponent(shortCode)}/verify?${query}`));
  }

  /**
   * Delete a payment link. Give the link's `id`, not its short code.
   */
  async deletePaymentLink(linkId: string): Promise<{ success: boolean }> {
    if (!linkId) throw new ValidationError('linkId is required');
    return toSuccess(await this.request('DELETE', `/api/v1/payment-links/${encodeURIComponent(linkId)}`));
  }

  // ============================================
  // Webhooks
  // ============================================

  /**
   * Add a webhook. The answer has the secret, and it is shown only this one time.
   */
  async createWebhook(params: WebhookParams): Promise<Webhook> {
    const { url, events } = params;
    
    if (!url) throw new ValidationError('url is required');
    if (!events || events.length === 0) throw new ValidationError('events are required');
    
    return this.request<Webhook>('POST', '/api/v1/webhooks', { url, events });
  }

  /**
   * List all webhooks
   */
  async listWebhooks(): Promise<Webhook[]> {
    return this.request<Webhook[]>('GET', '/api/v1/webhooks');
  }

  /**
   * Delete a webhook
   */
  async deleteWebhook(webhookId: string): Promise<{ success: boolean }> {
    if (!webhookId) throw new ValidationError('webhookId is required');
    return toSuccess(await this.request('DELETE', `/api/v1/webhooks/${encodeURIComponent(webhookId)}`));
  }

  /**
   * Get a new secret for a webhook. The old one stops at once.
   */
  async rotateWebhookSecret(webhookId: string): Promise<Webhook> {
    if (!webhookId) throw new ValidationError('webhookId is required');
    return this.request<Webhook>('POST', `/api/v1/webhooks/${encodeURIComponent(webhookId)}/rotate-secret`);
  }

  /**
   * Send yourself a test message. It is sent in the background: status is "queued".
   */
  async testWebhook(webhookId: string, eventType: string = 'payment_link.order.verified'): Promise<{ success: boolean; statusCode?: number; status?: string; message?: string }> {
    if (!webhookId) throw new ValidationError('webhookId is required');
    const params = new URLSearchParams({ webhook_id: webhookId, event_type: eventType });
    return this.request('POST', `/api/v1/webhooks/test?${params.toString()}`);
  }

  async getWebhookEvents(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/webhooks/events');
  }

  async getWebhookLogs(params: { webhookId?: string; status?: string; limit?: number } = {}): Promise<{ logs: any[] }> {
    const query = new URLSearchParams();
    if (params.webhookId) query.set('webhook_id', params.webhookId);
    if (params.status) query.set('status', params.status);
    if (params.limit) query.set('limit', String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request('GET', `/api/v1/webhooks/logs${suffix}`);
  }

  // ============================================
  // Crypto Payments
  // ============================================

  /**
   * Get crypto prices in dollars, for example `prices.BTC`.
   */
  async getCryptoPrices(symbol?: string): Promise<Record<string, any>> {
    if (symbol) {
      const one = await this.request<any>('GET', `/api/v1/crypto/rate/${encodeURIComponent(symbol.toUpperCase())}`);
      return { ...one, [symbol.toUpperCase()]: one?.price_usd };
    }
    const all = await this.request<any>('GET', '/api/v1/crypto/rates');
    return { ...all?.rates, ...all };
  }

  /**
   * Create a crypto payment intent
   */
  async createCryptoPayment(params: CryptoPaymentParams): Promise<CryptoPayment> {
    const { amountUsd, currency, walletAddress, chain } = params;
    
    if (!amountUsd) throw new ValidationError('amountUsd is required');
    if (!currency) throw new ValidationError('currency is required');
    if (!walletAddress) throw new ValidationError('walletAddress is required');
    
    return readable(await this.request('POST', '/api/v1/crypto/generate-intent', {
      amount_usd: amountUsd,
      currency: currency.toUpperCase(),
      wallet_address: walletAddress,
      chain: chain || 'TRON'
    }));
  }

  /**
   * Verify a crypto payment
   */
  async verifyCryptoPayment(referenceId: string, transactionHash?: string): Promise<VerificationResult> {
    if (!referenceId) throw new ValidationError('referenceId is required');
    
    return toResult(await this.request('POST', '/api/v1/crypto/verify-reference', {
      reference_id: referenceId,
      transaction_hash: transactionHash
    }));
  }

  // ============================================
  // PayPal — not available: the API answers 404. Methods kept so existing code still compiles.
  // ============================================

  /** @deprecated PayPal is not available; the API answers 404. */
  async paypalStatus(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/paypal/status');
  }

  /** @deprecated PayPal is not available; the API answers 404. */
  async createPayPalOrder(params: PayPalOrderParams): Promise<Record<string, any>> {
    if (!params.amount) throw new ValidationError('amount is required');
    return this.request('POST', '/api/v1/paypal/create-order', {
      amount: params.amount,
      currency: params.currency || 'USD',
      description: params.description
    });
  }

  /** @deprecated PayPal is not available; the API answers 404. */
  async capturePayPalOrder(orderId: string): Promise<Record<string, any>> {
    if (!orderId) throw new ValidationError('orderId is required');
    return this.request('POST', '/api/v1/paypal/capture-order', { order_id: orderId });
  }

  /** @deprecated PayPal is not available; the API answers 404. */
  async getPayPalOrder(orderId: string): Promise<Record<string, any>> {
    if (!orderId) throw new ValidationError('orderId is required');
    return this.request('GET', `/api/v1/paypal/order/${orderId}`);
  }

  /** @deprecated PayPal is not available; the API answers 404. */
  async getPayPalWalletBalance(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/paypal/wallet/balance');
  }

  /** @deprecated PayPal is not available; the API answers 404. */
  async requestPayPalPayout(params: PayPalPayoutParams): Promise<Record<string, any>> {
    if (!params.amount) throw new ValidationError('amount is required');
    if (!params.recipientEmail) throw new ValidationError('recipientEmail is required');
    return this.request('POST', '/api/v1/paypal/payouts/request', {
      amount: params.amount,
      currency: params.currency || 'USD',
      recipient_email: params.recipientEmail,
      note: params.note
    });
  }

  // ============================================
  // Monitoring & Health
  // ============================================

  /**
   * Get detailed API health status
   */
  async getHealth(): Promise<HealthStatus> {
    return this.request<HealthStatus>('GET', '/api/v1/monitoring/health');
  }

  /**
   * Get provider status and uptime
   */
  async getProviderStatus(): Promise<ProviderStatus> {
    return this.request<ProviderStatus>('GET', '/api/v1/monitoring/providers');
  }

  /**
   * Get API usage metrics
   */
  async getMetrics(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/monitoring/metrics');
  }

  /**
   * Get system uptime data
   */
  async getUptime(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/monitoring/uptime');
  }

  // ============================================
  // Notifications
  // ============================================

  /**
   * Get notification settings
   */
  async getNotificationSettings(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/notifications/settings');
  }

  /**
   * Configure Telegram notifications
   */
  async configureTelegram(config: TelegramConfig): Promise<{ success: boolean; testSent: boolean }> {
    const { botToken, chatId, notifyOnPayment, notifyOnSecurity } = config;
    
    if (!botToken) throw new ValidationError('botToken is required');
    if (!chatId) throw new ValidationError('chatId is required');
    
    return this.request('POST', '/api/v1/notifications/telegram/configure', {
      bot_token: botToken,
      chat_id: chatId,
      notify_on_payment: notifyOnPayment !== false,
      notify_on_security: notifyOnSecurity !== false
    });
  }

  /**
   * Send test Telegram notification
   */
  async testTelegram(): Promise<{ success: boolean; message: string }> {
    return this.request('POST', '/api/v1/notifications/telegram/test', {});
  }

  /**
   * Disable Telegram notifications
   */
  async disableTelegram(): Promise<{ success: boolean }> {
    return this.request('DELETE', '/api/v1/notifications/telegram');
  }

  // ============================================
  // Wallet & Transactions
  // ============================================

  /**
   * List your transactions. The server reads limit (1 to 1000) and mode.
   */
  async listTransactions(filters?: { status?: string; provider?: string; limit?: number; mode?: 'live' | 'test' }): Promise<any[]> {
    const given = Object.entries(filters || {}).filter(([, value]) => value !== undefined && value !== null);
    const params = new URLSearchParams(given.map(([key, value]) => [key, String(value)])).toString();
    return this.request('GET', `/api/v1/transactions/history${params ? '?' + params : ''}`);
  }

  /**
   * Get current subscription
   */
  async getSubscription(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/subscriptions/status');
  }

  /**
   * Get API usage stats
   */
  async getUsage(): Promise<Record<string, any>> {
    return this.request('GET', '/api/v1/analytics/api-usage');
  }

  private normalizePromoCodeParams(params: Partial<PromoCodeParams>): Record<string, any> {
    return {
      code: params.code,
      discount_type: params.discountType,
      discount_value: params.discountValue ?? params.discountPercent,
      discount_percent: params.discountPercent,
      max_discount_amount: params.maxDiscountAmount,
      min_order_amount: params.minOrderAmount,
      max_uses: params.maxUses,
      max_uses_per_customer: params.maxUsesPerCustomer,
      starts_at: params.startsAt,
      expires_at: params.expiresAt,
      active: params.active,
      applies_to_link_ids: params.appliesToLinkIds,
      allowed_providers: params.allowedProviders,
      metadata: params.metadata
    };
  }

  // ============================================
  // Internal Request Method
  // ============================================

  private async request<T>(method: string, path: string, body?: Record<string, any> | FormData): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    
    const headers: Record<string, string> = {
      'X-API-Key': this.apiKey,
      'User-Agent': 'ShegerPay-JS/2.4.0'
    };

    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    const options: RequestInit = {
      method,
      headers
    };

    if (body && method !== 'GET') {
      options.body = isFormData ? body : JSON.stringify(body);
    }

    // The time limit covers the whole answer, not only its first line.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, { ...options, signal: controller.signal });
      text = await response.text();
    } catch (error: any) {
      if (controller.signal.aborted) {
        throw new ShegerPayError('Request timed out', 408, 'GEN_002');
      }
      throw new ShegerPayError(`Request failed: ${error.message}`, 500);
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) throw errorFrom(response, text);
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ShegerPayError('The answer was not JSON', response.status, 'GEN_001');
    }
  }
}

// ============================================
// Webhook Verification Helper
// ============================================

/**
 * Compute an HMAC-SHA256 hex digest via WebCrypto.
 * Node.js 18 has it in the crypto module only, not as a global.
 */
async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const subtle: SubtleCrypto = globalThis.crypto?.subtle ?? (await nodeModule('crypto')).webcrypto.subtle;
  const encoder = new TextEncoder();
  const key = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuffer = await subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Constant-time string comparison — never early-exits on a mismatched byte. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verify webhook signature.
 *
 * Pass the X-ShegerPay-Signature-V2 header: it also covers the time, so an old
 * message sent again is refused after 5 minutes. The older X-ShegerPay-Signature
 * (sha256=<hex>) still works, without that protection.
 *
 * `payload` is the body exactly as it came, as text or bytes, before JSON.parse.
 * A missing or broken signature answers false.
 */
export async function verifyWebhookSignature(
  payload: string | Uint8Array,
  signature: string | string[] | null | undefined,
  secret: string
): Promise<boolean> {
  if (typeof signature !== 'string' || !signature || !secret) return false;
  if (typeof payload !== 'string') {
    if (!(payload instanceof Uint8Array)) return false;
    payload = new TextDecoder('utf-8', { ignoreBOM: true }).decode(payload);
  }
  const v2 = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(signature);
  if (v2) {
    if (Math.abs(Date.now() / 1000 - Number(v2[1])) > 300) return false;
    return timingSafeEqual(await hmacSha256Hex(secret, `${v2[1]}.${payload}`), v2[2]);
  }
  const expected = await hmacSha256Hex(secret, payload);
  const provided = signature.startsWith('sha256=') ? signature.slice(7) : signature;
  return timingSafeEqual(expected, provided);
}

export interface RedirectSignatureParams {
  status?: string;
  shortCode?: string;
  short_code?: string;
  transactionId?: string;
  transaction_id?: string;
  amountPaid?: number | string;
  amount_paid?: number | string;
  currency?: string;
}

/**
 * Verify signed payment-link redirect parameters.
 *
 * Redirect is buyer UX only. Always confirm payment server-side with the
 * order status API or the signed webhook before fulfilling an order.
 */
export async function verifyRedirectSignature(
  params: RedirectSignatureParams,
  signature: string | null | undefined,
  secret: string
): Promise<boolean> {
  if (!params || typeof signature !== 'string' || !signature || !secret) return false;
  // MUST match the backend signer exactly:
  //   status|short_code|transaction_id|amount_paid|currency
  // amount_paid is taken verbatim from the redirect query param (the backend
  // signs the same str(amount_paid) it appends) — do NOT reformat it.
  const amountPaid = params.amountPaid ?? params.amount_paid ?? '';
  const payload = [
    params.status || '',
    params.shortCode || params.short_code || '',
    params.transactionId || params.transaction_id || '',
    String(amountPaid),
    params.currency || '',
  ].join('|');

  const expected = await hmacSha256Hex(secret, payload);
  const provided = signature.startsWith('sha256=') ? signature.slice(7) : signature;
  return timingSafeEqual(expected, provided);
}

// ============================================
// Exports
// ============================================

export default ShegerPay;
