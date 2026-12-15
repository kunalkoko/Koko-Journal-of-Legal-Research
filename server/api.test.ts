import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createDatabase } from './db.ts';
import { createApiRouter } from './apiRouter.ts';

async function createTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jnlr-api-test-'));
  const uploadsDir = path.join(tmpDir, 'uploads');
  const { db } = createDatabase(':memory:', uploadsDir);

  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter(db, uploadsDir));

  const server = await new Promise<import('node:http').Server>((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
    s.on('error', reject);
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    cleanup: async () => {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('End-to-end Email OTP, Author isolation, PDF upload, Private Owner RBAC, and live PDF download', async () => {
  const prevPasscode = process.env.OWNER_PASSCODE;
  delete process.env.OWNER_PASSCODE;

  const { baseUrl, cleanup } = await createTestServer();

  try {
    // 1. Owner starts unconfigured on fresh DB
    const status0 = await fetch(`${baseUrl}/api/owner/status`).then((r) => r.json());
    assert.equal(status0.configured, false);

    // 2. First-run one-time Owner activation succeeds and locks forever
    const ownerSetupRes = await fetch(`${baseUrl}/api/owner/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kunal2005singhh@gmail.com',
        displayName: 'Kunal Koko',
        password: 'VeryStrongOwnerPassword#2026',
      }),
    });
    assert.equal(ownerSetupRes.status, 201);
    const ownerAuth = await ownerSetupRes.json();
    assert.equal(ownerAuth.user.role, 'owner');
    assert.ok(ownerAuth.token);

    // Second setup attempt must be permanently blocked (403)
    const secondSetup = await fetch(`${baseUrl}/api/owner/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'attacker@evil.test',
        displayName: 'Attacker',
        password: 'AnotherStrongPassword123',
      }),
    });
    assert.equal(secondSetup.status, 403);

    // 3. Public registration / OTP cannot hijack or sign in to Owner account
    const otpOwnerAttempt = await fetch(`${baseUrl}/api/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kunal2005singhh@gmail.com' }),
    });
    assert.equal(otpOwnerAttempt.status, 403);

    // 4. Author A registers seamlessly via Passwordless Email OTP
    const otpReq = await fetch(`${baseUrl}/api/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'author.a@law.edu',
        fullName: 'Adv. Ananya Verma',
      }),
    });
    assert.equal(otpReq.status, 200);
    const otpData = await otpReq.json();
    assert.equal(otpData.ok, true);
    assert.match(otpData.previewCode, /^\d{6}$/);

    const otpVerify = await fetch(`${baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'author.a@law.edu',
        code: otpData.previewCode,
      }),
    });
    assert.equal(otpVerify.status, 200);
    const authorA = await otpVerify.json();
    assert.equal(authorA.user.role, 'author');
    assert.equal(authorA.user.emailVerified, true);

    // 5. Author B registers via Email & Password
    const regBRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Rohan Mehta',
        email: 'author.b@law.edu',
        password: 'authorBPassword!',
      }),
    });
    assert.equal(regBRes.status, 201);
    const authorB = await regBRes.json();
    assert.equal(authorB.user.role, 'author');

    // 6. Regular Author CANNOT access Owner APIs (strict 403)
    const forbiddenBackup = await fetch(`${baseUrl}/api/owner/backup`, {
      headers: { Authorization: `Bearer ${authorA.token}` },
    });
    assert.equal(forbiddenBackup.status, 403);

    // 7. Author A uploads a real PDF manuscript
    const fakePdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'ascii');
    const fd = new FormData();
    fd.append('authorName', 'Adv. Ananya Verma');
    fd.append('authorEmail', 'author.a@law.edu');
    fd.append('affiliation', 'National Law University');
    fd.append('designation', 'LL.M. Scholar');
    fd.append('coAuthors', '');
    fd.append('title', 'Constitutional Proportionality in Digital Surveillance');
    fd.append(
      'abstract',
      'This paper evaluates constitutional proportionality doctrine and privacy safeguards under contemporary digital surveillance statutes.'
    );
    fd.append('keywordsText', 'Constitutional Law, Privacy, Surveillance');
    fd.append('category', 'Constitutional Law');
    fd.append('submissionType', 'research_paper');
    fd.append('fileName', 'surveillance_proportionality.pdf');
    fd.append('fileSizeBytes', String(fakePdfBytes.length));
    fd.append('manuscriptContentText', '');
    fd.append('originalityDeclared', 'true');
    fd.append('copyrightConsent', 'true');
    fd.append('spamAnswer', '7');
    fd.append('expectedSpamAnswer', '7');
    fd.append('file', new Blob([fakePdfBytes], { type: 'application/pdf' }), 'surveillance_proportionality.pdf');

    const submitRes = await fetch(`${baseUrl}/api/manuscripts`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authorA.token}` },
      body: fd,
    });
    assert.equal(submitRes.status, 201);
    const submitted = await submitRes.json();
    assert.equal(submitted.manuscript.status, 'Submitted');
    assert.equal(submitted.manuscript.hasUploadedFile, true);

    // 8. Strict Author Isolation: Author B sees 0 manuscripts and gets 403 on Author A's file
    const wsB = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${authorB.token}` },
    }).then((r) => r.json());
    assert.equal(wsB.manuscripts.length, 0);
    assert.equal(wsB.usersList.length, 0);

    const stealFileRes = await fetch(
      `${baseUrl}/api/manuscripts/${submitted.manuscript.id}/file`,
      { headers: { Authorization: `Bearer ${authorB.token}` } }
    );
    assert.equal(stealFileRes.status, 403);

    // Author A CAN download their own uploaded manuscript
    const ownFileRes = await fetch(
      `${baseUrl}/api/manuscripts/${submitted.manuscript.id}/file`,
      { headers: { Authorization: `Bearer ${authorA.token}` } }
    );
    assert.equal(ownFileRes.status, 200);
    const ownFileBuf = Buffer.from(await ownFileRes.arrayBuffer());
    assert.equal(ownFileBuf.toString('ascii'), fakePdfBytes.toString('ascii'));

    // 9. Owner sees all manuscripts, approves & publishes Author A's paper live, and public PDF download serves actual uploaded PDF
    const wsOwner = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${ownerAuth.token}` },
    }).then((r) => r.json());
    assert.equal(wsOwner.manuscripts.length, 1);
    assert.equal(wsOwner.usersList.length, 3);

    const pubRes = await fetch(
      `${baseUrl}/api/editorial/manuscripts/${submitted.manuscript.id}/publish`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ownerAuth.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ editorialNotes: 'Approved by Founder & Publisher.' }),
      }
    );
    assert.equal(pubRes.status, 201);
    const published = await pubRes.json();
    assert.equal(published.publication.uploadedFileName, 'surveillance_proportionality.pdf');

    const publicPdfRes = await fetch(
      `${baseUrl}/api/publications/${published.publication.id}/file`
    );
    assert.equal(publicPdfRes.status, 200);
    const downloadedPdf = Buffer.from(await publicPdfRes.arrayBuffer());
    assert.equal(downloadedPdf.toString('ascii'), fakePdfBytes.toString('ascii'));

    // 10. Password Reset flow works for Author B
    const resetReq = await fetch(`${baseUrl}/api/auth/request-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'author.b@law.edu' }),
    }).then((r) => r.json());
    assert.match(resetReq.previewCode, /^\d{6}$/);

    const resetConfirm = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'author.b@law.edu',
        code: resetReq.previewCode,
        newPassword: 'BrandNewPassword#2026',
      }),
    });
    assert.equal(resetConfirm.status, 200);

    // Old password fails, new password succeeds
    const oldLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'author.b@law.edu', password: 'authorBPassword!' }),
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'author.b@law.edu', password: 'BrandNewPassword#2026' }),
    });
    assert.equal(newLogin.status, 200);
  } finally {
    if (prevPasscode !== undefined) process.env.OWNER_PASSCODE = prevPasscode;
    await cleanup();
  }
});

test('Founder Control, Editorial Application & Activation, Granular Permission Isolation, Approval Centre, Suspension, Audit Logs & Automated Founder Notifications', async () => {
  const prevPasscode = process.env.OWNER_PASSCODE;
  delete process.env.OWNER_PASSCODE;

  const { baseUrl, cleanup } = await createTestServer();

  try {
    // 1. Founder setup rejects non-designated email and succeeds for designated Founder email
    const badFounderSetup = await fetch(`${baseUrl}/api/owner/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'impostor@other.com',
        displayName: 'Impostor',
        password: 'VeryStrongPassword#2026',
      }),
    });
    assert.equal(badFounderSetup.status, 403);

    const founderRes = await fetch(`${baseUrl}/api/owner/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kunal2005singhh@gmail.com',
        displayName: 'Kunal Koko',
        password: 'FounderSecurePassword#2026',
      }),
    });
    assert.equal(founderRes.status, 201);
    const founder = await founderRes.json();
    assert.equal(founder.user.role, 'owner');

    // 2. Public registration fails for Founder email; succeeds for regular author and triggers Founder email log
    const hijackRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Fake Founder',
        email: 'kunal2005singhh@gmail.com',
        password: 'Password123!',
      }),
    });
    assert.equal(hijackRes.status, 403);

    const authorRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Dr. Meera Iyer',
        email: 'meera.iyer@law.edu',
        password: 'AuthorPassword#2026',
      }),
    });
    assert.equal(authorRes.status, 201);
    const author = await authorRes.json();

    // Failed login must NOT trigger Founder login notification
    const emailLogsBeforeFail = await fetch(`${baseUrl}/api/owner/email-logs`, {
      headers: { Authorization: `Bearer ${founder.token}` },
    }).then((r) => r.json());
    const loginAlertsBeforeFail = emailLogsBeforeFail.logs.filter(
      (l: { templateType: string }) => l.templateType === 'founder_notifyLogin'
    ).length;

    const failedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'meera.iyer@law.edu', password: 'WrongPassword!' }),
    });
    assert.equal(failedLogin.status, 401);

    const emailLogsAfterFail = await fetch(`${baseUrl}/api/owner/email-logs`, {
      headers: { Authorization: `Bearer ${founder.token}` },
    }).then((r) => r.json());
    const loginAlertsAfterFail = emailLogsAfterFail.logs.filter(
      (l: { templateType: string }) => l.templateType === 'founder_notifyLogin'
    ).length;
    assert.equal(loginAlertsAfterFail, loginAlertsBeforeFail);

    // Successful login DOES trigger Founder login notification
    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'meera.iyer@law.edu', password: 'AuthorPassword#2026' }),
    });
    assert.equal(goodLogin.status, 200);

    const emailLogsAfterSuccess = await fetch(`${baseUrl}/api/owner/email-logs`, {
      headers: { Authorization: `Bearer ${founder.token}` },
    }).then((r) => r.json());
    const loginAlertsAfterSuccess = emailLogsAfterSuccess.logs.filter(
      (l: { templateType: string }) => l.templateType === 'founder_notifyLogin'
    ).length;
    assert.equal(loginAlertsAfterSuccess, loginAlertsBeforeFail + 1);

    // 3. Public Editorial Application with CV PDF upload + Public Status Tracking
    const cvPdf = Buffer.from('%PDF-1.4\n%CV\n%%EOF\n', 'ascii');
    const appFd = new FormData();
    appFd.append('applicantName', 'Prof. Vikram Sen');
    appFd.append('applicantEmail', 'vikram.sen@nls.edu');
    appFd.append('designation', 'Associate Professor of Law');
    appFd.append('qualifications', 'Ph.D. (Law), LL.M.');
    appFd.append('affiliation', 'National Law School');
    appFd.append('requestedRole', 'editor');
    appFd.append('expertiseText', 'Constitutional Law, Jurisprudence');
    appFd.append('experience', '7 years editorial experience in peer-reviewed legal journals.');
    appFd.append('statement', 'Committed to upholding rigorous double-blind legal scholarship at JNLR.');
    appFd.append('cv', new Blob([cvPdf], { type: 'application/pdf' }), 'vikram_sen_cv.pdf');

    const applyRes = await fetch(`${baseUrl}/api/editorial-applications`, {
      method: 'POST',
      body: appFd,
    });
    assert.equal(applyRes.status, 201);
    const applied = await applyRes.json();
    assert.match(applied.trackingRef, /^JNLR-ED-\d{4}-[A-Z0-9]{6}$/);

    // Track publicly
    const trackRes = await fetch(`${baseUrl}/api/editorial-applications/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackingRef: applied.trackingRef,
        email: 'vikram.sen@nls.edu',
      }),
    });
    assert.equal(trackRes.status, 200);
    const tracked = await trackRes.json();
    assert.equal(tracked.status, 'Pending');

    // Founder downloads CV
    const cvDownload = await fetch(
      `${baseUrl}/api/owner/editorial-applications/${applied.application.id}/cv`,
      { headers: { Authorization: `Bearer ${founder.token}` } }
    );
    assert.equal(cvDownload.status, 200);
    assert.equal(Buffer.from(await cvDownload.arrayBuffer()).toString('ascii'), cvPdf.toString('ascii'));

    // 4. Founder approves application with ONLY research_paper_editor permission -> generates 1-time activation link
    const approveAppRes = await fetch(
      `${baseUrl}/api/owner/editorial-applications/${applied.application.id}/decision`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${founder.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          decision: 'Approved',
          assignedRole: 'editor',
          permissions: ['research_paper_editor'],
          reviewNote: 'Welcome to the JNLR Research Paper Desk.',
        }),
      }
    );
    assert.equal(approveAppRes.status, 200);
    const approvedApp = await approveAppRes.json();
    assert.ok(approvedApp.activationTokenPreview);
    assert.equal(approvedApp.application.status, 'Approved (Awaiting Activation)');

    // Approving an editor automatically adds their profile & bio to the public Team Member Lobby
    const catalogAfterApprove = await fetch(`${baseUrl}/api/public/catalog`).then((r) => r.json());
    const approvedLobbyEntries = catalogAfterApprove.boardMembers.filter(
      (m: { name: string }) => m.name === 'Prof. Vikram Sen'
    );
    assert.equal(approvedLobbyEntries.length, 1);
    assert.equal(approvedLobbyEntries[0].section, 'Editorial Board');
    assert.match(approvedLobbyEntries[0].roleTitle, /Research Paper Editor/);
    assert.equal(approvedLobbyEntries[0].qualifications, 'Ph.D. (Law), LL.M.');
    assert.ok(approvedLobbyEntries[0].expertise.includes('Constitutional Law'));
    assert.ok(approvedLobbyEntries[0].bio.length > 20);

    // Candidate verifies token & activates account (one-time)
    const verifyTokRes = await fetch(
      `${baseUrl}/api/editor-activation/verify?token=${encodeURIComponent(approvedApp.activationTokenPreview)}`
    );
    assert.equal(verifyTokRes.status, 200);
    const tokPreview = await verifyTokRes.json();
    assert.equal(tokPreview.applicantEmail, 'vikram.sen@nls.edu');

    const activateRes = await fetch(`${baseUrl}/api/editor-activation/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: approvedApp.activationTokenPreview,
        password: 'EditorStrongPassword#2026',
      }),
    });
    assert.equal(activateRes.status, 200);
    const editor = await activateRes.json();
    assert.equal(editor.user.role, 'editor');
    assert.deepEqual(editor.user.editorPermissions, ['research_paper_editor']);

    // Activation links userUid without duplicating the Team Member Lobby entry
    const catalogAfterActivate = await fetch(`${baseUrl}/api/public/catalog`).then((r) => r.json());
    const activatedLobbyEntries = catalogAfterActivate.boardMembers.filter(
      (m: { name: string }) => m.name === 'Prof. Vikram Sen'
    );
    assert.equal(activatedLobbyEntries.length, 1);
    assert.equal(activatedLobbyEntries[0].userUid, editor.user.uid);

    // Editor updating their own profile/bio automatically syncs their public Team Member Lobby card
    const updateBioRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${editor.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        bio: 'Updated Constitutional Law Editor Biography at JNLR.',
      }),
    });
    assert.equal(updateBioRes.status, 200);

    const catalogAfterBioUpdate = await fetch(`${baseUrl}/api/public/catalog`).then((r) => r.json());
    const updatedLobbyEntry = catalogAfterBioUpdate.boardMembers.find(
      (m: { userUid?: string }) => m.userUid === editor.user.uid
    );
    assert.ok(updatedLobbyEntry);
    assert.equal(updatedLobbyEntry.bio, 'Updated Constitutional Law Editor Biography at JNLR.');

    // Reusing the one-time token MUST fail
    const reuseRes = await fetch(`${baseUrl}/api/editor-activation/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: approvedApp.activationTokenPreview,
        password: 'AnotherPassword#2026',
      }),
    });
    assert.equal(reuseRes.status, 400);

    // 5. Strict Editor Permission Isolation:
    // Author submits 1 Research Paper AND 1 Legal Article + 1 Blog Post
    const makeMs = async (title: string, submissionType: 'research_paper' | 'legal_article') => {
      const mfd = new FormData();
      mfd.append('authorName', 'Dr. Meera Iyer');
      mfd.append('authorEmail', 'meera.iyer@law.edu');
      mfd.append('affiliation', 'Delhi Law Faculty');
      mfd.append('designation', 'Professor');
      mfd.append('coAuthors', '');
      mfd.append('title', title);
      mfd.append('abstract', 'An in-depth doctrinal analysis of constitutional jurisprudence and statutory interpretation.');
      mfd.append('keywordsText', 'Constitutional Law, Interpretation');
      mfd.append('category', 'Constitutional Law');
      mfd.append('submissionType', submissionType);
      mfd.append('fileName', `${submissionType}.pdf`);
      mfd.append('fileSizeBytes', String(cvPdf.length));
      mfd.append('manuscriptContentText', '');
      mfd.append('originalityDeclared', 'true');
      mfd.append('copyrightConsent', 'true');
      mfd.append('spamAnswer', '9');
      mfd.append('expectedSpamAnswer', '9');
      mfd.append('file', new Blob([cvPdf], { type: 'application/pdf' }), `${submissionType}.pdf`);
      const r = await fetch(`${baseUrl}/api/manuscripts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${author.token}` },
        body: mfd,
      });
      assert.equal(r.status, 201);
      return (await r.json()).manuscript;
    };

    const researchPaper = await makeMs('Doctrine of Basic Structure in Comparative Review', 'research_paper');
    const legalArticle = await makeMs('Recent Arbitration Amendments Note', 'legal_article');

    // Author submits a blog post -> must NOT be Published directly and must NOT appear in public catalog
    const blogRes = await fetch(`${baseUrl}/api/blog-posts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${author.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Supreme Court Hearing Note on Digital Privacy',
        postType: 'Daily News',
        category: 'Constitutional Law',
        authorName: 'Dr. Meera Iyer',
        summary: 'Summary of the constitution bench arguments regarding statutory privacy safeguards.',
        content: 'Detailed legal commentary analyzing the oral submissions and precedent cited during the hearing.',
        tagsText: 'Privacy, Supreme Court',
        publishDate: '2026-06-15',
        sourceOrCitation: 'Live Bench Note',
        featured: true,
        status: 'Published', // Attempt to bypass approval
      }),
    });
    assert.equal(blogRes.status, 201);
    const createdBlog = (await blogRes.json()).post;
    assert.notEqual(createdBlog.status, 'Published');

    const pubCatalogBefore = await fetch(`${baseUrl}/api/public/catalog`).then((r) => r.json());
    assert.equal(
      pubCatalogBefore.blogPosts.some((b: { id: string }) => b.id === createdBlog.id),
      false
    );

    // Editor workspace sees ONLY the Research Paper (NOT the Legal Article, NOT Founder users/audit logs)
    const editorWs = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${editor.token}` },
    }).then((r) => r.json());
    assert.equal(editorWs.manuscripts.length, 1);
    assert.equal(editorWs.manuscripts[0].id, researchPaper.id);
    assert.equal(editorWs.usersList.length, 0);
    assert.equal(editorWs.auditLogs.length, 0);

    // Editor CANNOT access Founder endpoints or directly publish
    const editorAuditAttempt = await fetch(`${baseUrl}/api/owner/audit-logs`, {
      headers: { Authorization: `Bearer ${editor.token}` },
    });
    assert.equal(editorAuditAttempt.status, 403);

    const editorDirectPublish = await fetch(
      `${baseUrl}/api/editorial/manuscripts/${researchPaper.id}/publish`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${editor.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }
    );
    assert.equal(editorDirectPublish.status, 403);

    // Editor cannot act on Legal Article outside their assigned permission scope
    const editorWrongTrack = await fetch(
      `${baseUrl}/api/editorial/manuscripts/${legalArticle.id}/accept-responsibility`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${editor.token}` },
      }
    );
    assert.equal(editorWrongTrack.status, 403);

    // 6. Editor accepts responsibility on Research Paper & recommends Rejection -> Founder overrides and Approves & Publishes!
    const acceptResp = await fetch(
      `${baseUrl}/api/editorial/manuscripts/${researchPaper.id}/accept-responsibility`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${editor.token}` },
      }
    );
    assert.equal(acceptResp.status, 200);

    const recReject = await fetch(
      `${baseUrl}/api/editorial/manuscripts/${researchPaper.id}/review-action`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${editor.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'recommend_reject',
          comments: 'Needs narrower comparative scope.',
        }),
      }
    );
    assert.equal(recReject.status, 200);
    const recRejectBody = await recReject.json();
    assert.equal(recRejectBody.manuscript.approvalStage, 'Awaiting Founder Approval');
    assert.equal(recRejectBody.manuscript.editorRecommendation, 'Recommend Rejection');

    // Founder overrides Editor recommendation -> Approve & Publish!
    const founderOverride = await fetch(
      `${baseUrl}/api/owner/approval/manuscript/${researchPaper.id}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${founder.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'approve_publish',
          notes: 'Founder override: seminal comparative value — approved for live publication.',
        }),
      }
    );
    assert.equal(founderOverride.status, 200);
    const overrideData = await founderOverride.json();
    assert.equal(overrideData.manuscript.status, 'Published');
    assert.ok(overrideData.publicationId);

    // Founder approves blog -> now visible in public catalog
    const approveBlogRes = await fetch(`${baseUrl}/api/owner/approval/blog/${createdBlog.id}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${founder.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'approve_publish', notes: 'Approved by Founder.' }),
    });
    assert.equal(approveBlogRes.status, 200);

    const pubCatalogAfter = await fetch(`${baseUrl}/api/public/catalog`).then((r) => r.json());
    assert.equal(
      pubCatalogAfter.blogPosts.some((b: { id: string }) => b.id === createdBlog.id),
      true
    );

    // 7. Founder suspends Editor account -> active Editor session is immediately revoked (401/403)!
    const suspendRes = await fetch(`${baseUrl}/api/owner/users/${editor.user.uid}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${founder.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ accountStatus: 'suspended', reason: 'Temporary leave.' }),
    });
    assert.equal(suspendRes.status, 200);

    const suspendedCheck = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${editor.token}` },
    });
    assert.equal(suspendedCheck.status, 401);

    // Suspending the editor automatically removes their auto-synced card from the public Team Member Lobby
    const catalogAfterSuspend = await fetch(`${baseUrl}/api/public/catalog`).then((r) => r.json());
    assert.equal(
      catalogAfterSuspend.boardMembers.some(
        (m: { name: string; userUid?: string }) =>
          m.userUid === editor.user.uid || m.name === 'Prof. Vikram Sen'
      ),
      false
    );

    // 8. Founder notification settings toggle + Audit logs verification
    const updateNotifRes = await fetch(`${baseUrl}/api/owner/notification-settings`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${founder.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ notifyLogin: false }),
    });
    assert.equal(updateNotifRes.status, 200);
    const updatedNotif = await updateNotifRes.json();
    assert.equal(updatedNotif.settings.notifyLogin, false);

    const auditRes = await fetch(`${baseUrl}/api/owner/audit-logs`, {
      headers: { Authorization: `Bearer ${founder.token}` },
    }).then((r) => r.json());
    assert.ok(auditRes.logs.length >= 5);
    assert.ok(
      auditRes.logs.some(
        (l: { actionType: string }) => l.actionType === 'founder_manuscript_approve_publish'
      )
    );
    assert.ok(
      auditRes.logs.some((l: { actionType: string }) => l.actionType === 'editor_account_activated')
    );
    assert.ok(
      auditRes.logs.some((l: { actionType: string }) => l.actionType === 'user_account_suspended')
    );
  } finally {
    if (prevPasscode !== undefined) process.env.OWNER_PASSCODE = prevPasscode;
    await cleanup();
  }
});

