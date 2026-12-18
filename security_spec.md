# KasirLoka Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Strict Tenant Isolation & PII Protection**: Every workspace document under `/users/{userId}` and all 12 subcollections (`branches`, `products`, `sales`, `kitchenTickets`, `tables`, `wasteLogs`, `customers`, `suppliers`, `cashflow`, `debts`, `assets`, `shifts`) is strictly private to `request.auth.uid == userId`. No cross-user reads or writes are permitted.
2. **Verified Identity Mandate**: Every write operation (`create`, `update`, `delete`) requires an authenticated user with `request.auth.token.email_verified == true`.
3. **Master Gate & Referential Integrity**: Every subcollection write verifies the parent `/users/{userId}` document exists (via `existsAfter` on `create` to allow atomic onboarding batches, and `exists` on `update`), and every branch-scoped entity (`products`, `sales`, `kitchenTickets`, `wasteLogs`, `cashflow`, `shifts`) verifies that `/users/{userId}/branches/{branchId}` exists.
4. **Immutable Ownership & Temporal Integrity**: `ownerId` MUST match `request.auth.uid` on creation and can NEVER change on update. `createdAt` MUST equal `request.time` on creation and can NEVER change on update. `updatedAt` MUST equal `request.time` on both creation and update.
5. **Terminal State Locking**:
   - `sales`: Once `status == 'Lunas'`, the transaction is locked and cannot be updated. Only `'Piutang' -> 'Lunas'` payment settlement is allowed.
   - `kitchenTickets`: Once `status == 'selesai'`, the ticket is locked against further updates.
   - `debts`: Once `status == 'Lunas'`, the debt record is locked against further updates.
   - `shifts`: Once `status == 'Selesai'`, the shift reconciliation record is locked against further updates.
   - `wasteLogs` and `cashflow`: Immutable audit logs (`allow update: if false;`).
6. **Bounded Payloads & Strict Schemas**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars). Every string enforces `.size()` limits, every array enforces `.size() <= MAX` plus first-element type validation, and every create enforces `hasAll` + `hasOnly` while every update uses action-based `affectedKeys().hasOnly(...)` preceded by `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Adversarial Payload / Action | Expected Result |
|---|---------------|-------------|------------------------------|-----------------|
| 1 | **Cross-Tenant PII Theft** | `GET /users/victimUid/customers/c1` | Authenticated as `attackerUid`, reading victim's customer phone/email | `PERMISSION_DENIED` |
| 2 | **Unverified Email Spoof** | `CREATE /users/uid1/branches/br-1` | `request.auth.token.email_verified = false` | `PERMISSION_DENIED` |
| 3 | **Identity Spoofing (ownerId)** | `CREATE /users/uid1/products/p-1` | `ownerId: "victimUid"` instead of `request.auth.uid` | `PERMISSION_DENIED` |
| 4 | **Shadow / Ghost Field Injection** | `CREATE /users/uid1` | Valid workspace fields plus `"isAdmin": true` | `PERMISSION_DENIED` |
| 5 | **ID Poisoning (1.5KB Junk ID)** | `CREATE /users/uid1/branches/<1500-char-id>` | Document ID exceeds 128 chars or contains invalid characters (`../bad`) | `PERMISSION_DENIED` |
| 6 | **Client Timestamp Forgery** | `CREATE /users/uid1/cashflow/cf-1` | `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` | `PERMISSION_DENIED` |
| 7 | **Orphaned Subcollection Write** | `CREATE /users/uid1/sales/tx-1` | `branchId: "nonexistent-branch"` | `PERMISSION_DENIED` |
| 8 | **Terminal State Unlock (Sale)** | `UPDATE /users/uid1/sales/tx-lunas` | Existing `status == 'Lunas'`, attempting to change `status: 'Piutang'` or `total: 0` | `PERMISSION_DENIED` |
| 9 | **Terminal State Unlock (Shift)** | `UPDATE /users/uid1/shifts/sh-closed` | Existing `status == 'Selesai'`, attempting to alter `actualCash` | `PERMISSION_DENIED` |
| 10 | **Value Poisoning on Allowed Key** | `UPDATE /users/uid1/products/p-1` | Updating allowed key `stock` with `"unlimited"` (string instead of number/null) | `PERMISSION_DENIED` |
| 11 | **Unbounded Array DoS** | `CREATE /users/uid1/products/p-bom` | `recipe` array containing 35 elements (exceeds max 30) | `PERMISSION_DENIED` |
| 12 | **Immutable Ledger Tampering** | `UPDATE /users/uid1/cashflow/cf-1` | Attempting to modify `amount` on an existing cashflow entry | `PERMISSION_DENIED` |
