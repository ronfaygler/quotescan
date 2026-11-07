# Google Sheets lead tracker — setup

Every successful survey submission appends a row to a Google Sheet, in both
a per-company tab and an "All Leads" tab. This is a one-time manual setup;
do it in your own Google account.

## 1. Google Cloud project + service account

1. Go to https://console.cloud.google.com and create (or pick) a project.
2. APIs & Services > Library: enable the **Google Sheets API**.
3. APIs & Services > Credentials > Create Credentials > **Service account**.
   Give it any name (e.g. `quotescan-leads`).
4. Open the new service account > Keys tab > Add Key > Create new key > JSON.
   This downloads a `.json` key file — treat it as a secret.
5. From that JSON file you need two values:
   - `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (keep the
     `\n` sequences as literal `\n` text when you paste it into an env var —
     the app un-escapes them.)

## 2. Create and share the spreadsheet

1. In your own Google Drive, create a new Google Sheet (e.g. "QuoteScan Leads").
2. Click **Share**, paste the service account's email
   (`client_email` from the JSON key), give it **Editor** access.
3. Copy the spreadsheet ID from its URL:
   `https://docs.google.com/spreadsheets/d/<THIS_PART>/edit`
   → `GOOGLE_SHEETS_SPREADSHEET_ID`

The app creates the "All Leads" tab and each company's tab automatically
the first time a lead comes in for it — you don't need to create any tabs
by hand.

## 3. Set the env vars

Add to `.env.local` (and to the production environment, e.g. Cloudflare
Workers Builds env vars):

```
GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY=
GOOGLE_SHEETS_SPREADSHEET_ID=
```

## 4. Columns and layout

Each tab (company tabs and "All Leads") has the same columns:

| A (hidden) | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| Lead ID | Date | Full Name | Phone Number | Email | Company | Status | Notes |

`Date` is the submission date, formatted `mm/dd/yy`.

- `Status` starts as `pending`; change it by hand to `quoted` or
  `sold` as the lead progresses. Every row's Status cell gets restricted to
  those three options via a dropdown (Sheets data validation), applied
  right after that row is written — so it applies to every new lead, in
  both brand-new and already-existing tabs. Rows written before this was
  added won't have it retroactively; add it to them by hand if needed
  (Data > Data validation).
- `Notes` starts blank.
- Column A is a hidden-by-convention unique ID used only to keep the two
  tabs in sync (see below) — feel free to hide that column in Sheets.

A small summary panel sits in columns **J/K** of every tab: `Pending`,
`Quoted` and `Sold` counts via whole-column `COUNTIF` formulas, plus an
`All` row (`=COUNTA(A2:A)`) counting every lead in that tab regardless of
status. These stay correct no matter how many rows get added — they don't
need to live at the very bottom to stay accurate.

Every tab also gets a **basic filter** (Sheets' Data > Create a filter)
applied across the header row and all data columns when the tab is first
created — click the dropdown arrow on the `Status` header to filter the
table down to just `pending`, `quoted`, or `sold` rows. Tabs created before
this was added won't have it retroactively; add it by hand if needed
(select the header row > Data > Create a filter).

## 5. Two-way sync between "All Leads" and company tabs

Google Sheets has no native two-way cell binding, so this is done with a
small Apps Script trigger that lives inside the spreadsheet itself:

1. In the spreadsheet, go to **Extensions > Apps Script**.
2. Delete the placeholder code and paste in the contents of
   [`apps-script/sync-leads.gs`](../apps-script/sync-leads.gs) from this repo.
3. Save (Ctrl+S). No further setup is needed — it's a simple `onEdit`
   trigger, so it starts working immediately without an authorization
   prompt, as long as it only touches sheets inside this same spreadsheet.

With that in place: editing the `Status` or `Notes` cell for a lead in
either the "All Leads" tab or its company tab copies the new value to the
matching row (matched by the hidden Lead ID) in the other tab.
