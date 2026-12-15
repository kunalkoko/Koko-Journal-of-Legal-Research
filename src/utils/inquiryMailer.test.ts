import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInquiryEmailPayload,
  buildInquiryMailtoHref,
  OFFICIAL_INQUIRY_EMAIL,
  resolveInquiryRecipientEmail,
  sendInquiryEmailDirect,
} from './inquiryMailer';

test('resolveInquiryRecipientEmail always normalizes to kunal2005singhh@gmail.com by default', () => {
  assert.equal(resolveInquiryRecipientEmail(), 'kunal2005singhh@gmail.com');
  assert.equal(resolveInquiryRecipientEmail(''), 'kunal2005singhh@gmail.com');
  assert.equal(resolveInquiryRecipientEmail('Kunal2005singhh@gmail.com'), 'kunal2005singhh@gmail.com');
  assert.equal(resolveInquiryRecipientEmail('custom@journal.org'), 'custom@journal.org');
});

test('buildInquiryEmailPayload sets Reply-To, formatted subject, table template, and inquiry fields', () => {
  const payload = buildInquiryEmailPayload(
    {
      name: 'Adv. Rohan Verma',
      email: 'rohan@law.edu',
      inquiryType: 'Manuscript Query',
      subject: 'Submission Status Inquiry',
      message: 'Please share the expected peer-review timeline for my constitutional law paper.',
    },
    'inq_12345'
  );

  assert.equal(payload._replyto, 'rohan@law.edu');
  assert.equal(payload._subject, '[JNLR Manuscript Query] Submission Status Inquiry');
  assert.equal(payload._template, 'table');
  assert.equal(payload._captcha, 'false');
  assert.equal(payload['Inquiry Reference'], 'inq_12345');
  assert.equal(payload['Sender Email'], 'rohan@law.edu');
});

test('buildInquiryMailtoHref produces valid encoded mailto link to kunal2005singhh@gmail.com', () => {
  const href = buildInquiryMailtoHref({
    name: 'Meera Nair',
    email: 'meera@example.com',
    inquiryType: 'Editorial Board Application',
    subject: 'Reviewer Application',
    message: 'Applying as peer reviewer in Intellectual Property Rights.',
  });

  assert.ok(href.startsWith(`mailto:${encodeURIComponent(OFFICIAL_INQUIRY_EMAIL)}?subject=`));
  assert.ok(href.includes(encodeURIComponent('[JNLR Editorial Board Application] Reviewer Application')));
  assert.ok(href.includes(encodeURIComponent('Meera Nair')));
});

test('sendInquiryEmailDirect posts JSON to FormSubmit AJAX endpoint for kunal2005singhh@gmail.com and handles success & activation states', async () => {
  let calledUrl = '';
  let sentBody: Record<string, string> = {};

  const mockSuccessFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calledUrl = String(input);
    sentBody = JSON.parse(String(init?.body || '{}')) as Record<string, string>;
    return new Response(JSON.stringify({ success: 'true', message: 'The form was submitted successfully.' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const okRes = await sendInquiryEmailDirect(
    {
      name: 'Priya Sharma',
      email: 'priya@law.edu',
      inquiryType: 'General Inquiry',
      subject: 'Call for Papers Query',
      message: 'Are comparative constitutional law submissions accepted for Volume 1?',
    },
    'inq_999',
    OFFICIAL_INQUIRY_EMAIL,
    mockSuccessFetch
  );

  assert.equal(calledUrl, 'https://formsubmit.co/ajax/kunal2005singhh%40gmail.com');
  assert.equal(sentBody._replyto, 'priya@law.edu');
  assert.equal(okRes.delivered, true);
  assert.equal(okRes.activationRequired, false);
  assert.equal(okRes.recipient, 'kunal2005singhh@gmail.com');

  const mockActivationFetch = (async () =>
    new Response(
      JSON.stringify({
        success: 'false',
        message: 'This form needs Activation. We have sent you an email containing an Activate Form link.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  const actRes = await sendInquiryEmailDirect(
    {
      name: 'Priya Sharma',
      email: 'priya@law.edu',
      inquiryType: 'General Inquiry',
      subject: 'First Inquiry',
      message: 'Testing first-time form activation flow.',
    },
    'inq_1000',
    OFFICIAL_INQUIRY_EMAIL,
    mockActivationFetch
  );

  assert.equal(actRes.delivered, false);
  assert.equal(actRes.activationRequired, true);
  assert.equal(actRes.recipient, 'kunal2005singhh@gmail.com');
});
