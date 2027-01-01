# Staff & Appointees

The tenant admin appoints and looks after the leaders of every campus: Principal, Vice Principal, Head Teacher, Bursar and Registrar. Teachers and other staff belong to their school; they are listed under **All Staff** but only the school changes them.

## What the page shows
- **Total Appointees**: the leaders above, anyone a school gave a leader's access, and each school's School Admin.
- **Campuses Covered**: campuses with a Principal or Head Teacher working there now.
- **Pending Invites**: leaders who have not signed in yet.
- **Export CSV** downloads the people listed at that moment.

## Appoint
1. Press **Appoint Staff**, type the name, email and phone, and choose the campus and office. Only offices that fit the campus's sections are shown.
2. The system makes the staff record, its staff number and the login, and emails the sign-in details. The temporary password is only in that email.
3. The person shows as **Pending** until they sign in. **Resend** sends a new temporary password.

An email that already belongs to another account is refused.

| Office | What the login can do |
|---|---|
| Principal | Principal |
| Vice Principal, Head Teacher | Head Teacher |
| Registrar | Registrar |
| Bursar | Non-teaching |

## Edit, suspend, restore
- A new office changes the login's access too. Someone with School Admin access keeps it.
- The email can be changed only before the first sign-in; the new address then gets a new login email.
- **Suspend** stops the login. A class teacher is also taken off their class. **Restore** opens the login again.

## Reassign
- The change happens at once; it can't be planned for a later date.
- Before someone moves to another campus, their old school must hand over their class, their lessons this term or later, and any parent meetings still to come. The page says which are left.
- They keep their email, password and staff number. Past attendance stays with the old school, and the new school's staff register starts the next day.
- The handover note is kept in the audit log, and emailed when the box is ticked.

School Admins are named on the school itself, so here they can only be sent their link again.

Every change is in the audit log. API: `/api/v1/appointees` (tenant admin only). Tests: `AppointeeServiceIT`.
