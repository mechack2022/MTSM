# Platform dashboard and activity log

For the platform (super) admin only. Tenant and school admins can't open these pages or their data.

| Page | Route | Data |
|---|---|---|
| Platform Dashboard (home after sign-in) | `/platform` | `GET /api/v1/platform/overview`, `/platform/charts` |
| Platform Activity | `/platform/activity` | `GET /api/v1/platform/activity`, `/activity/filters` |

## What is recorded
- Every request that creates, changes or deletes something, in any tenant: who, role, tenant, school, what, to whom, when, IP address, device, and whether it worked.
- Views that were refused, and two private downloads: report card PDFs and a child's transfer pack.
- What scheduled jobs write to the audit log.
- Older audit entries, copied once at the first start.

**Not recorded:** what was typed in a form (so no passwords or medical details), ordinary page views, each answer saved during an entrance test, requests with an expired sign-in, and Keycloak sign-ins or failed sign-ins (planned).

## What a school sees
A school's leaders (School Admin, Principal, Head Teacher) see a staff member's last 8 actions on their staff dossier: what was done, to what, and when. Only work done in that school shows. Help desk messages, things the person did as a parent, refused or failed actions, addresses and devices never show there.

## Outcomes
| Shown as | Meaning |
|---|---|
| Done | It worked |
| Refused | The person isn't allowed to do it |
| Not accepted | A rule or a mistake in the form stopped it |
| App error | The app failed |

"Important" marks actions worth a second look, such as deleting a learner, publishing results or changing someone's access.

## For developers
- `ActivityRecorder` runs after every `/api/v1` request. If recording fails, the error is logged and the request is not affected.
- Name each new changing endpoint in `ActivityCatalog`. Without a name it is still recorded, under a plain one, and `ActivityCatalogTest` fails.
- For before and after values, write an `AuditLog` entry with `changeFrom` and `changeTo`: it becomes part of the same line.
- Days are counted in Lagos time. "Last 7 days" includes today.
