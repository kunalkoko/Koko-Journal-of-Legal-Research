import type { ContactInquiry } from './journalLogic';

export const OFFICIAL_INQUIRY_EMAIL = 'kunal2005singhh@gmail.com';

export interface InquiryEmailInput {
  name: string;
  email: string;
  inquiryType: ContactInquiry['inquiryType'];
  subject: string;
  message: string;
}

export interface InquiryEmailDispatchResult {
  delivered: boolean;
  recipient: string;
  activationRequired: boolean;
  message: string;
}

/**
 * Resolves the target editorial inbox email, defaulting strictly to kunal2005singhh@gmail.com.
 */
export function resolveInquiryRecipientEmail(configuredEmail?: string): string {
  const cleaned = (configuredEmail || '').trim();
  if (!cleaned || cleaned.toLowerCase() === OFFICIAL_INQUIRY_EMAIL) {
    return OFFICIAL_INQUIRY_EMAIL;
  }
  return cleaned;
}

/**
 * Builds a structured FormSubmit AJAX payload that forwards every website inquiry
 * directly to kunal2005singhh@gmail.com with Reply-To set to the sender's email.
 */
export function buildInquiryEmailPayload(
  data: InquiryEmailInput,
  inquiryId: string
): Record<string, string> {
  const cleanName = data.name.trim().slice(0, 160);
  const cleanEmail = data.email.trim().slice(0, 200);
  const cleanSubject = data.subject.trim().slice(0, 240);
  const cleanMessage = data.message.trim().slice(0, 4000);

  return {
    name: cleanName,
    email: cleanEmail,
    _replyto: cleanEmail,
    _subject: `[KJLR ${data.inquiryType}] ${cleanSubject}`,
    _template: 'table',
    _captcha: 'false',
    'Inquiry Reference': inquiryId,
    'Inquiry Category': data.inquiryType,
    'Sender Name': cleanName,
    'Sender Email': cleanEmail,
    Subject: cleanSubject,
    Message: cleanMessage,
    Source: 'Koko Journal of Legal Research (KJLR)',
  };
}

/**
 * Builds a pre-filled mailto: href targeting kunal2005singhh@gmail.com for instant
 * email-client fallback or sending attachments directly.
 */
export function buildInquiryMailtoHref(
  data: InquiryEmailInput,
  recipientEmail: string = OFFICIAL_INQUIRY_EMAIL
): string {
  const target = resolveInquiryRecipientEmail(recipientEmail);
  const subject = `[KJLR ${data.inquiryType}] ${data.subject.trim()}`;
  const body = [
    `Name: ${data.name.trim()}`,
    `Email: ${data.email.trim()}`,
    `Category: ${data.inquiryType}`,
    '',
    data.message.trim(),
  ].join('\n');

  return `mailto:${encodeURIComponent(target)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Dispatches an inquiry directly to kunal2005singhh@gmail.com via FormSubmit's
 * zero-secret static-site AJAX email relay (works on both GitHub Pages and AI Studio).
 */
export async function sendInquiryEmailDirect(
  data: InquiryEmailInput,
  inquiryId: string,
  recipientEmail: string = OFFICIAL_INQUIRY_EMAIL,
  fetchImpl: typeof fetch = fetch
): Promise<InquiryEmailDispatchResult> {
  const target = resolveInquiryRecipientEmail(recipientEmail);
  const endpoint = `https://formsubmit.co/ajax/${encodeURIComponent(target)}`;
  const payload = buildInquiryEmailPayload(data, inquiryId);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let bodyJson: { success?: string | boolean; message?: string } = {};
    try {
      bodyJson = (await response.json()) as { success?: string | boolean; message?: string };
    } catch {
      bodyJson = {};
    }

    const msg = typeof bodyJson.message === 'string' ? bodyJson.message : '';
    const isSuccess =
      response.ok && (bodyJson.success === true || bodyJson.success === 'true');
    const needsActivation =
      !isSuccess && /activat|confirm/i.test(msg);

    return {
      delivered: isSuccess,
      recipient: target,
      activationRequired: needsActivation,
      message:
        msg ||
        (isSuccess
          ? `Inquiry email delivered directly to ${target}.`
          : `Could not confirm direct email relay to ${target}.`),
    };
  } catch (err) {
    return {
      delivered: false,
      recipient: target,
      activationRequired: false,
      message:
        err instanceof Error
          ? err.message
          : `Network error while forwarding inquiry to ${target}.`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
