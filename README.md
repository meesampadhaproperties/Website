# Mee Sampadha: Website and CRM

The public website and the staff CRM for **Mee Sampadha**, a real estate business in Hyderabad. One Next.js app serves both.

- **Public website** (`/`): home, about, projects, gallery, knowledge base, enquiry, careers, privacy policy, data deletion.
- **CRM** (`/crm`, staff login only, not linked from the public site): leads, inbox, bulk messaging, projects, Meta lead ads, reports, users and access.
- **WhatsApp bot** on the business number, with a chat view of every conversation inside the CRM.

> This repository is public. It contains **no passwords, keys or tokens**. All of those live in Vercel (live site) and in a private local file (`.env.local`). Never commit them.

---

## Contents
1. [Tech stack](#1-tech-stack)
2. [What the app does](#2-what-the-app-does)
3. [Project structure](#3-project-structure)
4. [Run it on your computer](#4-run-it-on-your-computer)
5. [Settings (environment variables)](#5-settings-environment-variables)
6. [Database](#6-database)
7. [WhatsApp](#7-whatsapp)
8. [Meta (Facebook and Instagram lead ads)](#8-meta-facebook-and-instagram-lead-ads)
9. [Email](#9-email)
10. [Scheduled jobs and reports](#10-scheduled-jobs-and-reports)
11. [SMS (disabled)](#11-sms-disabled)
12. [Search engines (SEO)](#12-search-engines-seo)
13. [Deploying](#13-deploying)
14. [Branches and workflow](#14-branches-and-workflow)
15. [Tests](#15-tests)
16. [Access control](#16-access-control)
17. [Troubleshooting](#17-troubleshooting)

---

## 1. Tech stack

| Part | Technology |
|---|---|
| Framework | Next.js 16 (App Router, server actions), React 19, TypeScript |
| Styling | Tailwind CSS |
| Database, login, file storage | Supabase (Postgres) |
| Hosting | Vercel (region Sydney) |
| Email | Resend |
| WhatsApp and Meta | WhatsApp Cloud API and Meta Graph API |
| SMS | MSG91 (disabled for now) |
| Scheduled reports | cron-job.org calling a secured endpoint |
| Excel and PDF | ExcelJS, jsPDF |

## 2. What the app does

**Public website**
- Pages driven from the CRM: projects (categories, videos, points, downloads, galleries).
- Project videos from YouTube, Instagram, Facebook, Vimeo, direct MP4 files or any page link.
- Enquiry form (name, mobile, optional email, message). Each enquiry becomes a lead.
- Careers form. It emails the team and does not create a lead.
- Structured data, `robots.txt` and `sitemap.xml` for Google (see section 12).

**CRM**
- **Leads:** add, edit, delete, import from Excel, follow-ups, enquiry history, full WhatsApp Activity chat. One lead per phone number: repeat enquiries are matched and added to the history.
- **Inbox:** leads coming from Meta lead ads.
- **Bulk Sender:** email, SMS and WhatsApp to selected leads. WhatsApp can be sent by the bot or opened manually. Includes the WhatsApp wallet card.
- **Projects:** areas, projects and documents shown on the website and sent by the bot.
- **Meta:** "Connect to Meta" (log in with Facebook, up to 5 accounts, pages and lead forms are added automatically) and lead form management.
- **Reports:** lead reports, plus scheduled reports by email and WhatsApp.
- **Modules:** lead statuses, sources, enquiry types, access control, welcome email template, report recipients and times.
- **Users and access:** staff accounts and roles.

**Reports**
- Six fixed times a day (IST): 6 AM, 9 AM, 12 PM, 3 PM, 6 PM, 9 PM.
- Each recipient picks their times. A report covers the time since that recipient's **previous selected slot**, so skipped slots are never lost (with only 6 AM and 6 PM selected, the 6 PM report covers 6 AM to 6 PM).
- An optional **master report** (every lead so far) can be added at chosen times.
- Email reports attach Excel files. WhatsApp reports send a signed download link, valid 7 days.

## 3. Project structure

```
app/
  (site)/            public website pages
  crm/               the CRM (leads, inbox, bulk-sender, projects, meta, modules, users, settings...)
  api/
    webhook/meta/        receives Meta page leads and WhatsApp messages
    cron/send-reports/   scheduled reports (called by cron-job.org)
    cron/reconcile-leads/ daily check for missed Meta leads (Vercel cron)
    auth/meta/           Connect to Meta (login and callback)
    reports/download/    signed report downloads
  connect/meta/      client-facing Meta connect page
  robots.ts, sitemap.ts   search engine files
components/          shared UI; components/site = public website parts
lib/
  whatsapp-bot.ts          the bot (sending, flow, saving to the CRM)
  whatsapp-bot-core.ts     pure bot logic (parsing, routing), easy to test
  whatsapp-window.ts       the 24-hour free-reply window
  whatsapp-wallet.ts       wallet maths
  reports/                 slots, windows, report data, Excel, signed links
  meta*.ts                 Meta login, ingest of leads, scopes, signatures
  welcome-email*.ts        welcome email
  site-config.ts           company details, URLs, contact info
  supabase/                database clients
proxy.ts             request proxy (login protection for /crm)
scripts/             database helper script
```

## 4. Run it on your computer

Requirements: Node.js 22 or newer, npm, and the project's settings file.

```bash
npm install
cp .env.local.example .env.local   # if you have the example file; otherwise create .env.local (see section 5)
npm run dev                         # http://localhost:3000
```

Other commands:

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (run before releasing) |
| `npm start` | Run the production build |
| `npm test` | Run the unit tests |

After changing `.env.local`, stop and restart `npm run dev`.

## 5. Settings (environment variables)

The app reads private details from settings, not from the code.
- **Live site:** Vercel → project **website** → Settings → Environment Variables. After a change, **redeploy**.
- **Your computer:** the file `.env.local` (git-ignored).

| Group | Settings |
|---|---|
| Website | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_COMPANY_NAME`, `MASTER_ADMIN_EMAIL` |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Email | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` |
| WhatsApp | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_BOT_ENABLED`, `WHATSAPP_COST_PER_MESSAGE`, `WHATSAPP_REPORT_TEMPLATE` |
| Meta | `META_APP_ID`, `NEXT_PUBLIC_META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `NEXT_PUBLIC_META_LOGIN_CONFIG_ID` |
| Reports | `CRON_SECRET` (also signs report links) |
| SMS (off) | `MSG91_AUTH_KEY` |
| Optional (have defaults) | `SITE_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `WHATSAPP_REPORT_MASTER_TEMPLATE`, `WHATSAPP_OTP_TEMPLATE`, `WHATSAPP_TEMPLATE_LANG`, `REPORT_LINK_SECRET`, `MSG91_COST_PER_SMS`, `MSG91_ROUTE_TYPE`, `STORAGE_LIMIT_GB` |

Values are kept privately (not in this repository). `CRON_SECRET`, the Supabase service key, the WhatsApp token, the Meta secret and the Resend key are sensitive: never share or commit them.

## 6. Database

Supabase Postgres. Main tables: `leads`, `lead_activities` (every call, email, WhatsApp message and status change), `crm_settings` (key/value settings), `report_recipients`, `whatsapp_report_recipients`, `report_dispatch_log` (stops a report being sent twice), `meta_accounts`, `project_integrations`, and the project, area and document tables.

The full schema is kept in `supabase_schema.sql` (in the project's requirements folder, outside this repository). New changes are applied as Supabase migrations. Use the **service client** only on the server (`lib/supabase/server.ts`); never expose the service key to the browser.

## 7. WhatsApp

The business number receives messages through the Meta webhook (`/api/webhook/meta`).

**Bot flow** (rule-based, English only, no staff takeover; every step is a button or list tap):
1. Any message → welcome with *Explore projects* and *Contact us*.
2. *Explore projects* → list of published projects (9 per page, *More projects*).
3. A project → its details, its documents, then *More projects / Contact us / Main menu*.
4. Every person becomes one lead (source WhatsApp). The exact conversation is saved and shown in the lead's **WhatsApp Activity**.

Turn the bot on or off with `WHATSAPP_BOT_ENABLED` (`true` = on).

**The 24-hour rule.** A reply within 24 hours of the customer's last message is free. Anything else must be an approved **template** and costs money. **Send by bot** in Bulk Sender handles both: free text inside the window, the paid template `crm_bulk_message` outside it. The panel shows the counts and the estimated cost first.

**Templates** (Meta → WhatsApp Manager):

| Template | Category | Used for |
|---|---|---|
| `crm_leads_report_utility` | Utility | Scheduled report to WhatsApp recipients |
| `crm_leads_report_master` | Marketing | Same, with a master report link |
| `crm_bulk_message` | Marketing | Send by bot to leads outside the 24 hours |

**Wallet.** The WhatsApp wallet card (Bulk Sender page) tracks the prepaid balance as recorded recharges minus Meta's spend. Meta does not expose the real balance through its API, so recharges are entered on the card. A low-balance warning shows when it falls under the set amount.

Customers who reply STOP are not yet excluded from bulk sends automatically.

## 8. Meta (Facebook and Instagram lead ads)

- CRM → **Meta** → *Connect to Meta* logs in with Facebook (Facebook Login for Business, configuration `NEXT_PUBLIC_META_LOGIN_CONFIG_ID`). Pages and lead forms are added automatically.
- Leads arrive through the webhook field `leadgen`. A daily job (`/api/cron/reconcile-leads`) catches any the webhook missed.
- Until Meta App Review gives Advanced Access, only people with a role on the Meta app (admin or tester) can connect pages.
- Setup steps are in the private `META_APP_SETUP.md`.

## 9. Email

Sent with Resend from `RESEND_FROM_EMAIL` (domain verified in Resend).
- **Welcome email** to new leads (Modules → Email Template). Off by default. Sends once per lead, only if the lead gave an email.
- **Scheduled reports** with Excel attached.
- **Bulk email** from Bulk Sender.
- **Careers applications** go to the careers mailbox.

## 10. Scheduled jobs and reports

| Job | Where | What |
|---|---|---|
| Reports | cron-job.org, `GET /api/cron/send-reports`, header `Authorization: Bearer <CRON_SECRET>`, timezone Asia/Kolkata, schedule `0 6,9,12,15,18,21 * * *` | Sends reports to recipients whose chosen times match |
| Lead check | Vercel cron (`vercel.json`), daily | Finds Meta leads the webhook missed |

The report endpoint decides by the clock which slot it is, and sends each report at most once per slot. Responses: `completed` or `skipped` = working, `401` = wrong secret, `503` = `CRON_SECRET` not set.

## 11. SMS (disabled)

SMS through MSG91 is built but switched off. Commercial SMS in India needs **DLT registration** (entity ID, sender ID, approved templates), which has to be completed first. Until then nothing is sent.

## 12. Search engines (SEO)

- `app/robots.ts` serves `/robots.txt`: public pages allowed; `/crm`, `/connect`, `/api` and `/auth` blocked.
- `app/sitemap.ts` serves `/sitemap.xml` listing every public page. Add new public pages to the list there.
- The site address comes from `NEXT_PUBLIC_SITE_URL`, falling back to `https://meesampadha.com`, so these files are never empty.
- Every public page has a title and description, Open Graph and Twitter tags, and the home page carries `RealEstateAgent` structured data.

**Submit to Google:** open Google Search Console, add the property `https://meesampadha.com`, verify it, then submit `https://meesampadha.com/sitemap.xml` under *Sitemaps*.

## 13. Deploying

The live site is on Vercel. A push to `main` deploys automatically.
1. Run `npm run build` locally first; it must pass.
2. Merge to `main` (see below).
3. If you changed a setting, redeploy after saving it in Vercel.

## 14. Branches and workflow

`feature/*` → `develop` (staging) → `main` (live). Do not commit directly to `main`. See `AGENTS.md` for the full rules for contributors and AI agents.

## 15. Tests

`npm test` runs the unit tests (bot logic, report windows and slots, phone matching, video links, the welcome email, Bulk Sender rules, wallet maths, access checks). Run it before every release.

## 16. Access control

Staff roles are set in CRM → Modules → **Access control**. Each role gets *none*, *view* or *edit* on: Dashboard, Leads, Meta, Projects, Inbox, Bulk Sender, Reports, Modules, Users and Settings. Only a **Super Admin** can delete leads and add wallet recharges.

## 17. Troubleshooting

| Problem | Likely cause |
|---|---|
| "CRON_SECRET is not configured" | Add `CRON_SECRET` to Vercel (or `.env.local` locally) and redeploy or restart |
| Bot does not reply | `WHATSAPP_BOT_ENABLED` is not `true`, the token expired, or the webhook is not subscribed |
| WhatsApp sends fail outside the 24 hours | The `crm_bulk_message` template is not approved yet |
| Wallet balance looks wrong | A recharge was not recorded on the wallet card |
| Sitemap is empty | An old build; redeploy (the fallback address is now built in) |
| Meta "Can't load URL" on Connect | `NEXT_PUBLIC_META_LOGIN_CONFIG_ID` missing or wrong |
| Reports not arriving | cron-job.org job disabled, wrong `CRON_SECRET`, or no recipient has that time selected |

## Licence

See `LICENSE`.
