import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));

test('firestore.rules starts with rules_version 2 and default deny safety net', () => {
  assert.ok(rulesContent.includes("rules_version = '2';"));
  assert.ok(rulesContent.includes('match /{document=**}'));
  assert.ok(rulesContent.includes('allow read, write: if false;'));
});

test('every collection in firebase-blueprint.json has an explicit match block in firestore.rules', () => {
  const paths = Object.keys(blueprint.firestore);
  for (const colPath of paths) {
    assert.ok(
      rulesContent.includes(`match ${colPath}`),
      `Missing match block in firestore.rules for ${colPath}`
    );
  }
});

test('enforces verified email on bootstrapped admin and prevents email spoofing', () => {
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes("isVerifiedUser() && request.auth.token.email == 'kunal2005singhh@gmail.com'"));
});

test('enforces double-blind isolation between manuscripts and blindReviews', () => {
  const msBlock = rulesContent.slice(
    rulesContent.indexOf('match /manuscripts/{manuscriptId}'),
    rulesContent.indexOf('match /blindReviews/{reviewId}')
  );
  const brBlock = rulesContent.slice(
    rulesContent.indexOf('match /blindReviews/{reviewId}'),
    rulesContent.indexOf('match /manuscriptMessages/{messageId}')
  );

  // Reviewers must NOT have read access to manuscripts
  assert.equal(msBlock.includes('isReviewer()'), false);
  // Authors must NOT have read access to blindReviews
  assert.equal(brBlock.includes('authorUid'), false);
  // Blind reviews require existing parent manuscript
  assert.ok(brBlock.includes('exists(/databases/$(database)/documents/manuscripts/$(incoming().manuscriptId))'));
});

test('enforces strict request.time timestamps and terminal state lock', () => {
  assert.ok(rulesContent.includes('incoming().createdAt == request.time'));
  assert.ok(rulesContent.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesContent.includes("existing().status != 'Published'"));
  assert.ok(rulesContent.includes("existing().reviewStatus != 'Completed'"));
});

test('secures visibilityOrders collection with fixed fee, consent gate, and admin-only updates', () => {
  const visBlock = rulesContent.slice(rulesContent.indexOf('match /visibilityOrders/{orderId}'));
  assert.ok(rulesContent.includes('data.serviceFeeInr is number && data.serviceFeeInr == 399'));
  assert.ok(rulesContent.includes('data.authorConsent == true'));
  assert.ok(rulesContent.includes('data.paymentConfirmed == true'));
  assert.ok(visBlock.includes("incoming().paymentStatus == 'Pending Verification'"));
  assert.ok(visBlock.includes("incoming().completionStatus in ['Received', 'In Progress']"));
  assert.ok(visBlock.includes('allow update: if isAdmin()'));
});

test('secures blogPosts collection with schema guard, draft isolation, and role-gated publishing', () => {
  const blogBlock = rulesContent.slice(rulesContent.indexOf('match /blogPosts/{postId}'));
  assert.ok(rulesContent.includes('function isValidBlogPost(data)'));
  assert.ok(blogBlock.includes("existing().status == 'Published'"));
  assert.ok(blogBlock.includes("resource.data.status == 'Published'"));
  assert.ok(blogBlock.includes("incoming().status == 'Draft' && incoming().featured == false"));
  assert.ok(blogBlock.includes('allow delete: if (isAdmin() || isEditor()) && isValidId(postId);'));
});

test('validates optional authorBio (<= 2000 chars) on manuscripts & publications while keeping blindReviews bio-free', () => {
  const pubFn = rulesContent.slice(
    rulesContent.indexOf('function isValidPublication(data)'),
    rulesContent.indexOf('function isValidManuscript(data)')
  );
  const msFn = rulesContent.slice(
    rulesContent.indexOf('function isValidManuscript(data)'),
    rulesContent.indexOf('function isValidBlindReview(data)')
  );
  const brFn = rulesContent.slice(
    rulesContent.indexOf('function isValidBlindReview(data)'),
    rulesContent.indexOf('function isValidManuscriptMessage(data)')
  );

  assert.ok(pubFn.includes("'authorBio'"));
  assert.ok(pubFn.includes('data.authorBio.size() <= 2000'));
  assert.ok(msFn.includes("'authorBio'"));
  assert.ok(msFn.includes('data.authorBio.size() <= 2000'));
  assert.equal(brFn.includes('authorBio'), false);
});

test('locks Admin exclusively to Owner email, blocks admins writes, and requires Owner-granted staff record for Editors/Reviewers', () => {
  const usersBlock = rulesContent.slice(
    rulesContent.indexOf('match /users/{userId}'),
    rulesContent.indexOf('match /admins/{userId}')
  );
  const adminsBlock = rulesContent.slice(
    rulesContent.indexOf('match /admins/{userId}'),
    rulesContent.indexOf('match /staff/{userId}')
  );
  const msBlock = rulesContent.slice(
    rulesContent.indexOf('match /manuscripts/{manuscriptId}'),
    rulesContent.indexOf('match /blindReviews/{reviewId}')
  );
  assert.ok(usersBlock.includes('allow create: if isSignedIn()'));
  assert.ok(usersBlock.includes("incoming().role == 'author' || isAdmin()"));
  assert.ok(usersBlock.includes("incoming().role in ['author', 'reviewer', 'editor']"));
  assert.ok(adminsBlock.includes('allow create: if false;'));
  assert.ok(adminsBlock.includes('allow update: if false;'));
  assert.ok(msBlock.includes('allow create: if isSignedIn()'));
  assert.ok(msBlock.includes('incoming().authorUid == request.auth.uid'));
  const isAdminFn = rulesContent.slice(
    rulesContent.indexOf('function isAdmin()'),
    rulesContent.indexOf('function isEditor()')
  );
  assert.ok(isAdminFn.includes('return isBootstrappedAdmin();'));
  assert.equal(isAdminFn.includes('/admins/'), false);
  assert.ok(rulesContent.includes("function isEditor() {\n      return isAdmin() || (\n        isSignedIn() &&"));
  assert.ok(rulesContent.includes("function isReviewer() {\n      return isSignedIn() &&"));
});

test('secures editorAccessRequests collection with UID-bound pending creation and Owner-only approval/revocation', () => {
  const reqBlock = rulesContent.slice(rulesContent.indexOf('match /editorAccessRequests/{requestId}'));
  assert.ok(rulesContent.includes('function isValidEditorAccessRequest(data)'));
  assert.ok(reqBlock.includes('existing().uid == request.auth.uid || isAdmin()'));
  assert.ok(reqBlock.includes('isSignedIn() && resource.data.uid == request.auth.uid'));
  assert.ok(reqBlock.includes("incoming().uid == request.auth.uid"));
  assert.ok(reqBlock.includes("incoming().status == 'Pending'"));
  assert.ok(reqBlock.includes("incoming().reviewedByEmail == ''"));
  assert.ok(reqBlock.includes('allow update: if isAdmin()'));
  assert.ok(reqBlock.includes('allow delete: if isAdmin()'));
});


