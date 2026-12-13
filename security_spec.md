# KJLR Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Double-Blind Anonymity**:
   - Assigned reviewers can NEVER read `/manuscripts/{manuscriptId}` (which contains `authorName`, `authorEmail`, `affiliation`, `coAuthors`).
   - Submitting authors can NEVER read `/blindReviews/{reviewId}` (which contains `reviewerUid` and `confidentialCommentsForEditor`).
2. **RBAC Privilege Integrity**:
   - Users registering their own `/users/{userId}` document may ONLY set `role: "author"`.
   - Users can NEVER self-promote to `admin`, `editor`, or `reviewer`. Only verified administrators (`isAdmin()`) may write to `/admins/{userId}`, `/staff/{userId}`, or alter `role` on `/users/{userId}`.
3. **PII Isolation**:
   - `/users/{userId}`, `/newsletterSubscribers/{subId}`, `/contactInquiries/{inquiryId}`, and `/emailNotifications/{notifId}` forbid blanket authenticated reads.
4. **Editorial State Integrity & Terminal Lock**:
   - Manuscripts must enter in `status: "Submitted"` with `originalityDeclared == true` and `copyrightConsent == true`.
   - Authors may only update a manuscript when its current status is `"Revision Required"`, and only to submit a revision (`fileName`, `fileSizeBytes`, `manuscriptContentText`, `status: "Under Peer Review"`, `updatedAt`).
   - Once a manuscript reaches `"Published"`, non-admin edits are rejected (terminal state lock).
5. **Temporal Integrity & Path Hardening**:
   - All `createdAt`, `updatedAt`, `sentAt`, `subscribedAt` timestamps MUST equal `request.time`.
   - All single-document operations validate document IDs with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Admin Promotion on Signup**: Creating `/users/{uid}` with `role: "admin"` -> MUST FAIL (`PERMISSION_DENIED`).
2. **Shadow Field Injection on Profile Update**: Updating `/users/{uid}` with extra field `isVerifiedAdmin: true` -> MUST FAIL.
3. **Reviewer Breaching Double-Blind Wall**: Reviewer calling `get` or `list` on `/manuscripts/{id}` -> MUST FAIL.
4. **Author Breaching Double-Blind Wall**: Author calling `get` or `list` on `/blindReviews/{id}` -> MUST FAIL.
5. **Identity Spoofing on Manuscript Create**: Authenticated user A submitting `/manuscripts/{id}` with `authorUid: "userB"` -> MUST FAIL.
6. **Status Shortcutting on Submit**: Author submitting `/manuscripts/{id}` with initial `status: "Published"` or `"Accepted"` -> MUST FAIL.
7. **Unauthorized Manuscript Mutation**: Author updating `status` to `"Accepted"` or modifying `editorialNotes` -> MUST FAIL.
8. **Terminal State Violation**: Editor modifying a manuscript whose `existing().status == "Published"` -> MUST FAIL.
9. **Timestamp Forgery**: Submitting any document with a client-backdated `createdAt` (`!= request.time`) -> MUST FAIL.
10. **Email Spoofing Admin Bypass**: Request with `request.auth.token.email == "kunal2005singhh@gmail.com"` and `email_verified == false` -> MUST FAIL.
11. **PII Scraping via List**: Non-admin user running `list` on `/users`, `/newsletterSubscribers`, or `/contactInquiries` -> MUST FAIL.
12. **Resource Exhaustion / ID Poisoning**: Creating `/manuscripts/<200-char-junk-id>` or an unbounded `keywords` list of 50 entries -> MUST FAIL.
