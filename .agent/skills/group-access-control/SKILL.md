---
name: group-access-control
description: Authorization and tenant-isolation rules for HackMate groups: membership checks, roles, scoped queries, 404-for-non-members, socket room authorization, invite security, and the route-matrix test. MUST be used whenever you add or change an endpoint, query, socket handler, invite logic or anything that reads or writes group data.
---
# Group access control
Goal: a user can only ever see or change data of groups they belong to, with the role they hold.

## Request pipeline (order matters)
`authenticate` → `requireGroupMember(groupId)` (loads membership; non-member → **404**, not 403) → `requireRole('admin'|'owner')` when needed (insufficient role → 403) → `validate(Zod strict)` → service.

## Rules
1. Never `Model.findById(id)` for group data. Use `scoped(groupId, Model)` helper that always adds `{ groupId }` to filters and updates.
2. Never trust `groupId` in a body; take it from the URL param after membership check.
3. Entities referenced by id (assignee, event link, team member) must be verified to belong to the same group.
4. Dashboard endpoints: first load the user's membership `groupId`s, then query `{ groupId: { $in } }`. Never accept groupIds from the client without intersecting.
5. Roles/permissions come from `packages/shared/permissions.ts`; UI hiding is cosmetic only.
6. Sockets: authenticate handshake via cookie + Origin check; `join` requires membership lookup; on member removal/leave call `evictFromGroupRooms(userId, groupId)`.
7. Invites: crypto-random codes (never Math.random), expiry, maxUses via atomic `findOneAndUpdate` with `$inc` and condition, revoke, rate limit, generic error text, idempotent if already a member. Invite grants Member only.
8. Owner cannot leave or be removed without transferring ownership.

## Required tests
- Route-matrix test (T2.4): iterate registered group routes; non-member → 404, member without role → 403. A new unguarded route must fail CI.
- Cross-group id test per module: user in group A requests entity of group B by id → 404.
