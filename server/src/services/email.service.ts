/**
 * Transactional email delivery.
 *
 * Uses Resend's REST API (no SDK dependency) when RESEND_API_KEY is set.
 * Without a key (local dev, tests) the message is logged to the server console
 * and kept in an in-memory outbox so the flow is still testable end to end.
 */
export interface PasswordResetEmail {
  to: string;
  name: string;
  code: string;
  expiresMinutes: number;
}

export interface SentEmail {
  to: string;
  subject: string;
  text: string;
  sentAt: Date;
  provider: 'resend' | 'console';
  providerId?: string;
}

const OUTBOX_LIMIT = 50;
const outbox: SentEmail[] = [];

/** Tests never send real mail, even when a key is present in the environment. */
function isTestRun(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
}

/** True when real delivery (Resend) is configured. */
export function isEmailDeliveryConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY) && !isTestRun();
}

/** Test/dev hook: recently "sent" messages, newest last. */
export function __getEmailOutbox(): SentEmail[] {
  return outbox;
}

/** Test/dev hook: drop recorded messages between cases. */
export function __clearEmailOutbox(): void {
  outbox.length = 0;
}

function remember(message: SentEmail): void {
  outbox.push(message);
  if (outbox.length > OUTBOX_LIMIT) outbox.splice(0, outbox.length - OUTBOX_LIMIT);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPasswordResetEmail(payload: PasswordResetEmail): { subject: string; text: string; html: string } {
  const name = payload.name.trim() || 'student';
  const subject = 'Your OMSCSync password reset code';
  const text = [
    `Hi ${name},`,
    '',
    `Your OMSCSync password reset code is ${payload.code}.`,
    `It expires in ${payload.expiresMinutes} minutes and can be used once.`,
    '',
    'If you did not request a password reset, you can ignore this message — your password will not change.',
    '',
    '— OMSCSync · Student Affairs and Services',
  ].join('\n');

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#71717a;">OMSCSync</p>
      <h1 style="margin:0 0 16px;font-size:22px;">Password reset code</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, use the code below to set a new password. It expires in ${payload.expiresMinutes} minutes and works once.</p>
      <p style="margin:24px 0;font-size:36px;font-weight:800;letter-spacing:0.35em;text-align:center;color:#134e4a;">${payload.code}</p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;">If you did not request this, you can ignore this email — your password will not change.</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Sends the reset code. Throws if the provider rejects the message so the caller
 * can cancel the pending request instead of leaving a code nobody received.
 */
export async function sendPasswordResetEmail(payload: PasswordResetEmail): Promise<{ delivered: boolean }> {
  const { subject, text, html } = buildPasswordResetEmail(payload);

  const apiKey = isEmailDeliveryConfigured() ? process.env.RESEND_API_KEY : undefined;
  const from = process.env.EMAIL_FROM || 'OMSCSync <onboarding@resend.dev>';

  if (!apiKey) {
    console.warn(`[email:dev] email delivery disabled — reset code for ${payload.to} is ${payload.code}`);
    remember({ to: payload.to, subject, text, sentAt: new Date(), provider: 'console' });
    return { delivered: false };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [payload.to], subject, text, html }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Email provider rejected the message (${response.status}): ${detail.slice(0, 300)}`);
  }

  const result = (await response.json().catch(() => ({}))) as { id?: string };
  remember({ to: payload.to, subject, text, sentAt: new Date(), provider: 'resend', providerId: result.id });
  return { delivered: true };
}
