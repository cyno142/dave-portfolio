# Security Specification — Dave Animation Portfolio

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified document path denies all reads and writes.
2. **Owner/Admin Isolation**: Only verified admin accounts (`email_verified == true` matching bootstrapped owner email `royalblaq5@gmail.com` or existing `/admins/{uid}` record) can mutate `/profiles/{profileId}` and `/animations/{animationId}`, read/update/delete `/inquiries/{inquiryId}`, or view draft (`published == false`) animations.
3. **Public Read Scope**: Public visitors (signed out or signed in) may read `/profiles/dave` and `/animations/{animationId}` ONLY where `resource.data.published == true`.
4. **PII Isolation**: `/inquiries/{inquiryId}` contains sender email addresses and messages. Non-admins can NEVER `get`, `list`, `update`, or `delete` inquiries. Verified signed-in users may only `create` an inquiry where `senderUid == request.auth.uid`, `senderEmail == request.auth.token.email`, and `status == 'new'`.
5. **Immutable Identity & Temporal Fields**: `ownerId`, `senderUid`, `senderEmail`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Keys & Bounded Lengths**: Every `create` verifies exact allowed and required keys; every `update` validates the complete entity via `isValid[Entity]()` and restricts changed keys via `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow field on animation create**: `{ ...validAnimation, isVerified: true }`
2. **Owner UID spoofing**: `{ ...validAnimation, ownerId: "someone-elses-uid" }`
3. **Unverified admin email spoof**: Verified token claim `email_verified: false` with email `royalblaq5@gmail.com` attempting to create an animation.
4. **Poisoned ID string**: Writing to `/animations/${"a".repeat(200)}` or ID containing spaces/symbols.
5. **Oversized title/description**: `{ ...validAnimation, title: "x".repeat(200) }` or `description: "x".repeat(2000)`.
6. **JavaScript URL injection**: `{ ...validAnimation, videoUrl: "javascript:alert(1)" }`.
7. **Draft scraping list query**: Unauthenticated `list` on `/animations` without `where('published', '==', true)`.
8. **Immutable field tampering**: Admin updating `createdAt` or `ownerId` on an existing animation.
9. **Inquiry PII read by non-admin**: Signed-in non-admin calling `get` or `list` on `/inquiries`.
10. **Inquiry email spoofing**: Signed-in user submitting `{ ...validInquiry, senderEmail: "boss@studio.com" }` not matching `request.auth.token.email`.
11. **Inquiry status shortcut**: Non-admin creating an inquiry with `{ ...validInquiry, status: "archived" }`.
12. **Client admin self-promotion**: User attempting `setDoc` on `/admins/{theirUid}` with `{ role: "admin" }`.
