# Campaign discovery additive contract

31 December 2026, unified user-authorized specification completion.

M11 requires location-based campaign discovery. `CampaignQuerySchema` adds optional `area` (trimmed, 2–120 characters), matching the organizing organization's public coarse area case-insensitively. This is the organizer's service area, not an asserted delivery coverage polygon. It applies to public `/campaigns` and private `/me/campaigns`, alongside existing search/category/organization/cursor filters. Filters execute before pagination.

Partnership contract revision: `1.2.0-discovery`. Completion's `myCampaigns` consumes the same query schema. Existing query fields, result DTOs, mutation authority and campaign consent rules stay compatible. No environment, price, dependency or safety policy changes.

Public queries still exclude drafts and unapproved organizers. Workspace queries retain active-member and invited-participant restrictions. Guests cannot use workspace queries. Private helper execution is unavailable directly to anon/authenticated roles. Other operations delegate to the tested prior functions, including live reliability behavior.

Implementation will use an appended migration, SQL privacy/filter/pagination assertions, bounded contract tests and browser request assertions. Hosted apply follows successful integration CI and the user's explicit hosted-migration authorization. This contract freeze alone is not implementation or release evidence.
