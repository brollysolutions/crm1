# Digital Brolly CRM

A private sales CRM with Indian currency formatting and Asia/Kolkata dates. This is an independent implementation inspired by Zoho CRM. It contains no Zoho source code, customer export or Zoho account connection.

## First use

1. Open Home. The workspace switcher in the sidebar shows **Demo** beside the organization when you are using sample data. Choose **Live records** for an empty, independent database scope. Switch back whenever you like. The workspace selection is remembered per browser.
2. Under **Setup**, enter your organization name, profile name, sales target and owner names. Choose the automation rules and stage requirements you want. Click **Save Changes**. Each workspace has separate settings.
3. Open **Leads** and create a test enquiry. With follow-up automation enabled, the CRM creates a task for its owner. Use the status menu, notes or related activities to record what happens next.
4. Choose **Convert Lead**. The app reuses a matching contact by email or phone, creates or matches the company when supplied, and optionally opens a deal. The original lead leaves the active list. Conversion has no undo command.
5. Open **Deals**. Drag cards horizontally on desktop or use the stage selector on each card. Closing a deal as won can create an onboarding task and update its account to Customer. **Related** links open linked records.
6. Open **Quotes** and create a quote. You can choose one product or enter a service description, unit price and quantity. Open the quote and choose **Convert to Invoice**. Record partial or full payments using distinct receipt references. Print from the document drawer or use your browser's Save as PDF option.
7. Use **Reports** for lead, owner and win statistics. **Forecasts** shows weighted open revenue plus closed amounts. These are sales estimates and booked amounts, separate from recorded payments.
8. Select **More actions** on Leads, Contacts, Accounts, Products, Courses or Enrollments to import Excel (.xlsx) or CSV files. Download the column template and keep the headings. Use an existing owner name or leave it blank. There is no row limit; large files are sent in batches of 500. Existing phone or email matches in the same people module are skipped. Export is available in every record module. Deleted records can be restored from Recycle Bin.

## Courses and enrollments

**Courses** holds each course batch: fee, trainer, batch start and end dates, mode (online, classroom or hybrid) and an optional seat limit. **Enrollments** records which student joined which course.

- Choose **Enroll Student** on a course, or create an enrollment and pick the course. The course fee is filled in automatically and can be changed for discounts. Picking an existing contact fills the student's name, email and phone.
- Choose **Record Fee Payment** on an enrollment to log installments with a unique receipt reference. Fee paid and balance due update automatically.
- A full batch, or a course marked Completed or Inactive, rejects new enrollments. Marking a student Dropped frees the seat. The same email or phone cannot be enrolled twice in one course; imports skip such rows.
- To import enrollments, create the courses first and put the exact course name in the **Course** column.

## Families, course pipeline and daily report

- **Guardians.** A contact can have a guardian (parent or payer). **Add Learner** on a contact creates a linked child. A shared phone with a different name is a sibling, not a duplicate; a shared email still means the same person.
- **Automatic course deals** (Admin Setup → Automation, on by default). Saving a lead, including an imported one, converts it into a contact plus a Course deal at stage New, in the batch chosen in **Interested in (course batch)**, with that batch's fee and start date. A repeat enquiry from the same person for a course with an open deal is added to that deal as a note. Staff whose profile cannot create contacts and deals keep a plain lead. **Leads** remains the log of every enquiry; converted ones are marked Converted and open their contact.
- **Pipelines.** Deals run on the **Course** pipeline (New, Contacted, Demo Scheduled, Demo Attended, Follow-up, Closed Won, Closed Lost) or the **Agency** pipeline (the original B2B stages). Deals saved before pipelines existed are Agency deals. Switch pipelines on the Deals page.
- **Demos.** Set a meeting's type to Demo. Booking a demo for a course deal moves it to Demo Scheduled; marking it Completed (Attended) moves it to Demo Attended. Deals never move backwards, closed and Agency deals are untouched, a demo linked to a contact applies to their only open course deal, and missing Blueprint fields leave the stage unchanged with a note. Mark it No-show, or choose **Reschedule** to close it and book the next one. **Enroll Student** on a course deal creates an enrollment linked to that deal.
- **Refunds.** The administrator can record refunds on invoices and enrollments with a unique reference.
- **Daily Report** (sidebar → Reports) shows unique leads, course interests, demos, enrollments, expected next-batch joins, overdue follow-ups, product orders and collections net of refunds. Group it by counsellor, lead source or any picklist field such as Brand; every column adds up to the total row. A record without its own brand uses the brand of the course, product or deal it links to.
- **Counsellor View** (Home → overview menu) is one person's working day: today's demos with Attended and No-show buttons, follow-ups due or overdue, course enquiries still waiting for a demo with a Book demo button, and students with fees pending. Its monthly enrollments and collections use the Daily Report calculation. Staff open on this view by default; the choice is remembered per browser.
- Staff see every course and product their profile allows. Only the administrator can export.

## Password sign-in

Once any account exists in the `auth_users` table, everyone signs in with their work email and password; until then the CRM uses the hosted (ChatGPT) or local development identity.

- Passwords are stored only as salted PBKDF2-SHA256 hashes (100,000 iterations). Session cookies are HttpOnly and SameSite=Lax; only a SHA-256 of each session token is stored. Sessions last 7 days.
- Five wrong passwords lock an account for 15 minutes. Accounts flagged `must_change` see only a change-password screen until they choose a new password of at least 8 characters.
- The profile menu has **Change password** (signs out other devices) and **Sign out**.
- An account's `user_id` names its own workspace. The administrator's must match the existing workspace owner (`development` locally; the hosted ChatGPT user ID in production) so the same records open. Staff use `staff:<email>`, and shared-team membership is matched by email as before.
- Apply `drizzle/0002_auth.sql` to each database, then insert accounts with pre-computed hashes. Never commit passwords or put them in seed files.

## Lead capture (website and walk-in)

**Admin Setup → Automation → Lead capture** creates a key per form (source Website or Walk-in). The key is shown once; only its SHA-256 is stored, and revoking it stops that form immediately.

- **Website:** paste the generated HTML form, or POST JSON or form data to `/api/leads` with `key`, `name`, `phone` and/or `email`, and optionally `course` (batch name or ID), `message`, `city`, `utm_source`, `utm_medium`, `utm_campaign`, `page` and `redirect` (a thank-you page URL). CORS is open for POST.
- **Walk-in:** open `/walk-in?key=…` on a reception tablet. Visitors choose an open course batch; the form clears itself after each enquiry.
- Each enquiry becomes a lead with its source and runs the normal rules: assignment, automatic course deal, follow-up task and duplicate handling. A repeat enquiry is recorded as a note instead of a duplicate deal.
- Protection: a hidden spam-trap field (bots receive a success response and nothing is stored), field validation and 30 submissions per key per minute (`intake_rate` table, migration `0003_intake.sql`).
- The hosted site must allow anonymous access to `/api/leads` and `/walk-in` for these forms to work.

## Admin Setup

Select **Admin Setup** in the sidebar or the gear at the top of the CRM. The direct address is `/admin` (`/#setup` still works). Staff who open it are returned to their dashboard. The main address `/` opens the dashboard for each role: Sales Overview for the administrator and for managers with team or all-record access, Counsellor View for staff who work their own records. Use the search box to find a setting. Changes are scoped to the current demo or live workspace. Save each section before leaving it.

| Area | What you can manage |
| --- | --- |
| General | Company and administrator names, working days, lead follow-up delay and monthly revenue target |
| Users & Control | Record owners, team membership, module permissions, assigned, department or all permitted records |
| Customization | Text, numeric, date and picklist fields, required fields on leads, deal probabilities and email drafts |
| Automation | Follow-up and onboarding rules, source or city routing and lead scoring |
| Process Management | Deal-stage requirements, lost deal reasons and access to qualified leads for conversion |
| Data Administration | CSV imports, JSON workspace export, activity review and recovery of deleted records |

### Employee directory

Open **Live records → Teams & Members → Employees**. Select a team or filter by manager, job role or access. Select a name to see the employee ID, work email, username, team, department, manager and direct reports. **Reporting lines** shows the hierarchy exactly as linked by employee ID. **Add Employee** and the pencil button maintain the directory. A blank department stays blank even when a team is known.

- **Add as owner** makes a name available for assigning work. Select **Assign task** on that employee's details to prefill the task owner. A new manual owner receives no automatic leads until an eligible profile is activated. Existing owners retain their previous routing behavior.
- **Set up access** opens a separate review. Employee roles and reporting lines never activate sign-ins or change permissions. Updates to an employee do not rename existing records, transfer a CRM login or rescope prior access.
- The employee directory is stored in D1 separately from CRM preferences. Only the administrator of the owning live workspace can read or edit it. The members list, staff responses, sample workspaces and ordinary workspace export do not include the directory. Linked CRM accounts and assigned records still include their own names, identifiers and contact details.
- The optional production secret `BROLLY_STAFF_V1` contains a one-time, scoped import of approved directory fields. The first authenticated request for that live workspace checks the account and workspace before inserting the directory if absent. Reopening the CRM keeps edits. No workbook, employee list, password or production secret is distributed with the source. A fresh installation starts with an empty directory.
- The import is a snapshot. Further edits to the original workbook do not automatically update the directory.

### Team access

Create a permission profile or select one of the eight defaults. Each of the eleven modules has **Hidden**, **View** or **Edit** access. Edit permits creation and updates. Only the workspace administrator can change settings, import, transfer ownership, delete and restore. Side effects also require access to the affected records. For example, assigning follow-up tasks on lead creation requires edit access to Tasks.

1. Open **Teams & Members** from the sidebar or **Admin Setup → Users & Control**. The direct link `/#teams` opens the live workspace. Sample memberships are separate.
2. Choose **Set up access** in the employee list or **CRM access → Add Member**. Enter a unique full name or link an existing owner. Use their exact ChatGPT sign-in email. Linking a name also links its historical records.
3. Choose the corresponding team. This selects a starter profile. You can change it before saving or customize its modules in **Permission Profiles**.
4. Choose **Assigned only** for individual staff, **Team records** for access to records owned by active members of their department, or **All records** to work across departments. The profile still limits the modules. Check the preview and choose **Save Member**.
5. In ChatGPT, open **Sites → Digital Brolly CRM → Share** and invite the same email as a viewer. CRM membership and site sharing are separate. The form sends no invitation. Signing in through the main URL opens the sole shared live workspace automatically. Otherwise choose the organization's live workspace from **Switch workspace**. Personal workspaces have separate records.
6. Assign a task to the new owner. Use the owner filter to view a person or team. The administrator can check visible record counts under **Data Sharing Settings**.

| Default profile | Edit | View only |
| --- | --- | --- |
| Sales | Leads, contacts, accounts, deals, tasks, calls, meetings, quotes | Products |
| AI Development | Tasks, calls, meetings, cases | Contacts, accounts, deals |
| Digital Marketing | Leads, contacts, tasks, calls, meetings | Accounts, deals |
| Agency | Tasks, calls, meetings, cases | Accounts, contacts, deals |
| HR | Tasks, meetings | None |

Disabled members lose access on subsequent shared requests. To offboard someone, open their edit dialog, clear **Enable CRM access**, save, and remove their separate access under **Share**. Reassign open work, update assignment rules and remove unused owner labels before reusing any names. Removing a membership alone retains its assignment label. Information already downloaded stays with the recipient.

### Automation and reporting

- An explicitly selected record owner takes precedence. With automatic assignment enabled, the first matching assignment rule selects the owner. Multiple selected owners rotate independently for each rule. Unmatched leads use the general owner rotation. Automatic rotation skips inactive staff and profiles without lead editing rights. An empty eligible list falls back to the administrator. Standalone owner labels remain eligible. Manual owners added through the employee directory are excluded until an eligible member is enabled. Team members create records under their own name.
- Matching uses case-insensitive exact values. A rule may use source, company, city or lead status. Previewing a rule does not create a record. Editing the rule list resets the per-rule rotation counters.
- Set working days and follow-up delay under General. A lead due on a closed day moves to the next working day. Times use IST.
- Scoring adds the enabled criteria for contact details, referral and lead status and clamps the result to 0–100. Changes affect existing records. Forecast probabilities are adjustable for each open stage.
- The email template editor supports {{name}}, {{company}}, {{owner}}, {{email}} and {{phone}}. Select a template on a record with an email address to preview it and open your mail app. Sending stays under your control.
- Audit Log retains the 200 most recent successful changes since this update, with the signed-in email and time. It does not record every page view or reproduce edits from before this version. Export JSON contains sensitive data. Keep the file private. There is no automated JSON restore.

## Local development

Use Node.js 24 and npm. Extract the full archive, including the hidden .openai directory. Open a terminal in the extracted directory. For a new local checkout run the following commands in order.

```sh
npm ci
npm run build
npm run db:local
npm run dev
```

Open the local address printed by the dev server. Run db:local only once for a new, empty database. For an existing installation apply only pending migrations. For later sessions run just `npm run dev`. Local data lives in .wrangler/state and is separate from the hosted app. The development server uses a local identity when hosted identity headers are absent. Keep it bound to localhost. Production requires the hosting platform's authenticated user context and a D1 binding named DB. Do not expose a development preview to the internet.

```sh
npm run typecheck
npm test
```

The test suite covers conversions, duplicate prevention, task ownership and recovery, billing, stage rules, activity dates and isolated seed data. SQL migrations are in drizzle. Use `npm run db:generate` after editing db/schema.ts and apply only pending migrations.

## Code map

| Path | Responsibility |
| --- | --- |
| app/page.tsx and app/ui.tsx | Workspace, navigation, notifications, search and shared controls |
| app/home.tsx | Dashboard, date ranges, revenue, open stages and tasks |
| app/records.tsx | Lists, bulk selection, saved columns and Kanban boards |
| app/forms.tsx | Details, notes, timeline, conversion, imports and payments |
| app/extra.tsx | Reports, forecast, calendar and recovery |
| app/admin.tsx and app/admin.css | Searchable Setup and administrator editors |
| app/teams.tsx | Member directory, profiles, department controls and access preview |
| app/policy.ts and app/team.ts | Team access, record filtering, change checks, assignment and scoring |
| app/model.ts and app/commands.ts | Types, CRM rules, transitions, validations and linked record commands |
| app/seed.ts | Generated demonstration records |
| app/api/crm/route.ts | Authenticated workspace queries and atomic commands |
| db/schema.ts and drizzle | D1 tables, keys and migrations |
| tests/crm.test.ts | Automated business-rule tests |

## Operational boundaries

- Personal workspaces use the signed-in identity. Shared membership uses the authenticated email and server-side checks. Use a trusted hosting layer that verifies these identity headers. Reporting lines are descriptive. CRM permissions depend on the configured membership, profile and record scope.
- The backend checks workspace revision numbers before writing. An outdated tab refreshes on conflict. Save edits again after reviewing the new state.
- The app loads one workspace at a time and evaluates rules against its records. This is suitable for initial small workloads. Introduce indexed record queries, server pagination, access reviews, backups, load testing and recovery tests before scaling to large datasets.
- The Blueprint feature enforces selected required fields for each deal stage. It does not provide a full transition diagram editor. Custom fields store strings with type validation. Only lead fields can be made mandatory.
- The forecast defaults to probabilities of 10%, 25%, 50%, 75% and 90% for open stages. Won deals use 100% and lost deals use 0%. Current open totals use all open deals. The period controls the comparison date. Historical pipeline figures estimate past status from current amounts and creation and closure dates.
- The workspace follows India Standard Time. Notifications are in-app due and overdue reminders. Calls and emails use device links. Integrations with phone providers, marketing platforms, payment processors, mailboxes and Zoho are outside this build.
- Quotes and invoices support a single line and manual payment tracking. They are internal commercial records. Tax invoicing, settlement verification, refunds and credit notes are outside this build.
- Poppins is distributed with its license in public/Poppins-LICENSE.txt. The yellow logo and favicon are the Digital Brolly website assets and belong to Digital Brolly.

## Product references

- [Zoho CRM interface comparison](https://help.zoho.com/portal/en/kb/crm/using-crm-for-everyone/transition-guide/articles/zoho-crm-ui-comparison)
- [Lead conversion](https://help.zoho.com/portal/en/kb/crm/sales-force-automation/leads/articles/convert-leads)
- [Kanban views](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/kanban-views)


- [Zoho administrator quick start](https://help.zoho.com/portal/en/kb/crm/getting-started/articles/admin-quick-start)
- [Zoho users and profiles](https://help.zoho.com/portal/en/kb/crm/organization-settings/user-management/articles/an-overview-of-user-management-in-zoho-crm)
