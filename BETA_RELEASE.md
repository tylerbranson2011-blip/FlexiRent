# KAVOLTRI beta release — December 20, 2026

## Scope and operating decisions
- Continue the connection-only beta, with a mobile storefront, real inventory, messages, owner self-certification, public profiles, reviews and a private administrator dashboard.
- Focus initial outreach on Kentucky and nearby communities, not a nationwide advertising spend. Search remains available by ZIP and state.
- No booking, deposits, payments, identity verification claims or charging owners. Preserve the 30-day introductory trial / $9.99 proposal for a separately approved paid launch.
- Preserve the previous main branch and existing users, listings, and conversations. Do not publish public rentals until launch gates are met.
- Initial beta categories remain trailers, towable campers and equipment. Boats, ATVs/UTVs, drivable vehicles and other higher-risk categories require a review before enabling.

## Implemented
- Responsive storefront, owner acquisition CTAs, category quick filters, helpful empty states, simpler accurate beta copy.
- Owner dashboard role-specific navigation, mandatory ZIP when creating listings, better photo-upload retry behavior, inventory refresh on auth changes.
- Password reset link handling (requires configured allowed redirect URLs).
- Private listing, conversation and general safety reports; administrator status inbox; report submission and message rate limits.
- Database-level message immutability and read-receipt integrity, selected-only contact RPC.
- Existing Supabase beta safety migration applied December 20, 2026; no customer rows removed, no billing.

## Verification
- Static and syntax tests passed locally (7 Node and 15 Python tests).
- Supabase migration rollback dry run succeeded. Live permission verification confirmed report RLS, anon denial, reporter identity cannot be forged, participant message body remains insertable but cannot be updated, read receipts cannot be forged on insert, listing contact RPC is signed-in only.
- Transactional authenticated checks confirmed a reporter could view their own report and an unrelated non-admin member could not; all test reports rolled back.
- The Kavoltri Playwright browser and static CI jobs passed on GitHub, including mobile discovery, owner onboarding, and authenticated reporting with mocked backend data. A legacy gallery test fixture was updated to supply verified email and required acknowledgments rather than weakening the app safeguards. Live end-to-end authentication remains to be verified.

## Before public launch
- Resolve legal draft 0.2, full renter acknowledgment/version storage, entity/contact details, privacy and account deletion policy, state/category review.
- Review existing shared database (including legacy booking functions, direct-contact and profile disclosures, public photo bucket, and existing identity verification requirements). Separate staging and production, verify backups/restores, test verified email signup, password reset, consent gating, messages, photo permissions, report moderation and account isolation with distinct fictional users.
- Confirm Cloudflare preview build/deployment and allowlisted Supabase email redirect URLs. Decide whether to enable public publishing separately. Keep subscription billing disabled until expressly approved.
- Recruit a small cohort of real local owners; measure qualified inquiries per active published listing and owner retention before expanding or charging. Founding 100 remains a preview concept; allocation must be server-controlled before public award.
