# Niraspire Nexus — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Strict Multi-Tenant Isolation**: Every document inside `/organizations/{orgId}/...` requires the caller to be an active member of `{orgId}` (`exists(/organizations/{orgId}/members/{uid})` with `status == 'active'`).
2. **No Self-Role Escalation**: A member cannot modify their own `role` or `status` field. Only `owner` or `admin` can update member roles.
3. **First-Owner Onboarding**: Creating `/organizations/{orgId}` requires `ownerId == request.auth.uid` and `email_verified == true`. Creating `/organizations/{orgId}/members/{userId}` with `role == 'owner'` requires matching `get(/organizations/{orgId}).data.ownerId == request.auth.uid`.
4. **Immutable Posted Financial Records**: `/organizations/{orgId}/transactions/{txId}` is append-only. Delete is strictly denied. Updates are denied except marking a `posted` transaction as `reversed` by `owner`, `admin`, or `finance_manager`.
5. **Financial Role Isolation**: Writing invoices, transactions, profit policies, and settlements requires `role in ['owner', 'admin', 'finance_manager']`.
6. **AI Governance Gate**: `/organizations/{orgId}/aiProposals/{id}` cannot be self-approved by non-authorized roles. Approval/rejection requires `owner`, `admin`, or `project_lead`.
7. **PII Isolation**: `/users/{userId}` containing `email` is readable and writable strictly by `request.auth.uid == userId`.
8. **Audit Trail Immutability**: `/organizations/{orgId}/auditLogs/{logId}` is append-only (`allow update, delete: if false;`).
9. **Server-Side Secret Isolation**: `GEMINI_API_KEY` is accessed strictly inside `server.ts` and never sent to the browser bundle.
10. **NL2SQL Sandbox Isolation**: AI Research Lab NL2SQL queries execute strictly against an isolated in-memory sample dataset using a SELECT-only AST/regex allowlist guard with row limits.
11. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_-]+$` with length `<= 128`. All strings have bounded lengths.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/organizations/org_demo/clients/cli_1`.
2. Authenticated non-member reading `/organizations/org_other/projects/prj_1`.
3. Member updating their own `/members/{uid}` document with `{ role: "owner" }`.
4. `engineer` creating a transaction in `/transactions/tx_99`.
5. Any member deleting a posted transaction in `/transactions/tx_1`.
6. Creating a document with an oversized 200-character ID or invalid characters (`../bad`).
7. Creating an organization with `ownerId` set to another user's UID.
8. Injecting an unknown shadow field `{ isVerified: true }` on client creation.
9. Updating an existing audit log entry in `/auditLogs/log_1`.
10. Unverified email account (`email_verified: false`) performing writes.
11. Reading another user's `/users/{otherUid}` document containing PII email.
12. `member` approving an AI proposal in `/aiProposals/prop_1`.
