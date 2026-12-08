import { google, type sheets_v4 } from "googleapis";

export interface LeadRow {
  fullName: string;
  phone: string;
  email: string;
  company: string;
  referralFriendName?: string;
}

export const ALL_LEADS_TAB = "All Leads";

const HEADERS = [
  "Lead ID",
  "Date",
  "Full Name",
  "Phone Number",
  "Email",
  "Company",
  "Status",
  "Notes",
];

function formatDateMMDDYY(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

// Summary panel lives off to the side (columns I/J) instead of literally at
// the bottom of the data: whole-column COUNTIF formulas stay correct no
// matter how many rows get appended below, with no need to shift them down.
const STATUS_COLUMN_INDEX = 6; // zero-based: A..H -> 0..7, G = Status

export const STATUS_OPTIONS = ["pending", "quoted", "sold", "cancelled"];

const STATUS_COLORS: Record<string, { red: number; green: number; blue: number }> = {
  pending: { red: 1, green: 0.898, blue: 0.6 },
  quoted: { red: 0.792, green: 0.882, blue: 1 },
  sold: { red: 0.788, green: 0.894, blue: 0.745 },
  cancelled: { red: 0.957, green: 0.78, blue: 0.78 },
};

const SUMMARY_LABEL_COLUMN_INDEX = 9; // column J
const SUMMARY_VALUE_COLUMN_INDEX = 10; // column K

const SUMMARY_FORMULAS = [
  ["Pending", '=COUNTIF(G:G,"pending")'],
  ["Quoted", '=COUNTIF(G:G,"quoted")'],
  ["Sold", '=COUNTIF(G:G,"sold")'],
  ["Cancelled", '=COUNTIF(G:G,"cancelled")'],
  ["All", "=COUNTA(A2:A)"],
];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name} env var`);
  }
  return value;
}

function getSheetsClient(): sheets_v4.Sheets {
  const email = requireEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const privateKey = requireEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY").replace(
    /\\n/g,
    "\n"
  );

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    // gaxios falls back to importing `node-fetch` whenever there's no
    // `window` global -- true in the Cloudflare Workers runtime. Its gzip
    // auto-decompression doesn't work there, so Google's (gzip-compressed)
    // responses came back as raw compressed bytes. The native global
    // `fetch` decompresses correctly, so use it directly instead.
    transporterOptions: { fetchImplementation: fetch },
  });

  return google.sheets({ version: "v4", auth });
}

// Sheets tab titles can't contain : \ / ? * [ ] and are capped at 100 chars.
export function sanitizeTabName(name: string): string {
  return name.replace(/[:\\/?*[\]]/g, "-").slice(0, 100);
}

async function getExistingTabs(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string
): Promise<Map<string, number>> {
  const res = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties(title,sheetId)",
  });
  const tabs = new Map<string, number>();
  for (const sheet of res.data.sheets ?? []) {
    const title = sheet.properties?.title;
    const sheetId = sheet.properties?.sheetId;
    if (title !== undefined && title !== null && sheetId !== undefined && sheetId !== null) {
      tabs.set(title, sheetId);
    }
  }
  return tabs;
}

async function createTab(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabName: string
): Promise<number | undefined> {
  const addSheetRes = await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{ addSheet: { properties: { title: tabName } } }],
    },
  });
  const sheetId = addSheetRes.data.replies?.[0]?.addSheet?.properties?.sheetId;

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${tabName}'!A1:H1`,
    valueInputOption: "RAW",
    requestBody: { values: [HEADERS] },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${tabName}'!J1:K${SUMMARY_FORMULAS.length}`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: SUMMARY_FORMULAS },
  });

  if (sheetId !== undefined) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            setBasicFilter: {
              filter: {
                range: {
                  sheetId,
                  startRowIndex: 0,
                  startColumnIndex: 0,
                  endColumnIndex: HEADERS.length,
                },
              },
            },
          },
        ],
      },
    });

    for (const status of STATUS_OPTIONS) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [
            {
              addConditionalFormatRule: {
                index: 0,
                rule: {
                  ranges: [
                    {
                      sheetId,
                      startRowIndex: 1,
                      startColumnIndex: STATUS_COLUMN_INDEX,
                      endColumnIndex: STATUS_COLUMN_INDEX + 1,
                    },
                  ],
                  booleanRule: {
                    condition: {
                      type: "TEXT_EQ",
                      values: [{ userEnteredValue: status }],
                    },
                    format: { backgroundColor: STATUS_COLORS[status] },
                  },
                },
              },
            },
          ],
        },
      });
    }

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: STATUS_OPTIONS.map((status, i) => ({
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: i,
              endRowIndex: i + 1,
              startColumnIndex: SUMMARY_LABEL_COLUMN_INDEX,
              endColumnIndex: SUMMARY_VALUE_COLUMN_INDEX + 1,
            },
            cell: {
              userEnteredFormat: { backgroundColor: STATUS_COLORS[status] },
            },
            fields: "userEnteredFormat.backgroundColor",
          },
        })),
      },
    });
  }

  return sheetId ?? undefined;
}

async function ensureTabExists(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabName: string,
  tabs: Map<string, number>
): Promise<number | undefined> {
  const existing = tabs.get(tabName);
  if (existing !== undefined) return existing;

  const sheetId = await createTab(sheets, spreadsheetId, tabName);
  if (sheetId !== undefined) tabs.set(tabName, sheetId);
  return sheetId;
}

// The Status cell gets its dropdown applied here, right after the row lands,
// rather than once over a bulk range when the tab is created: inserting a
// fresh row doesn't carry over a pre-existing validation rule, so
// re-asserting it per row is what actually keeps every row (old or new)
// restricted to the same options.
async function applyStatusDropdown(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          setDataValidation: {
            range: {
              sheetId,
              startRowIndex: rowNumber - 1,
              endRowIndex: rowNumber,
              startColumnIndex: STATUS_COLUMN_INDEX,
              endColumnIndex: STATUS_COLUMN_INDEX + 1,
            },
            rule: {
              condition: {
                type: "ONE_OF_LIST",
                values: STATUS_OPTIONS.map((value) => ({
                  userEnteredValue: value,
                })),
              },
              strict: true,
              showCustomUi: true,
            },
          },
        },
      ],
    },
  });
}

// Newest leads belong at the top, right under the header, instead of at the
// bottom: insert a blank row at row 2, write the lead into it, then reapply
// the Status dropdown there (inserting a row doesn't carry over the
// existing rows' validation rule).
async function insertRowAtTop(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabName: string,
  sheetId: number | undefined,
  row: string[]
): Promise<void> {
  if (sheetId === undefined) {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `'${tabName}'!A:H`,
      valueInputOption: "RAW",
      insertDataOption: "OVERWRITE",
      requestBody: { values: [row] },
    });
    return;
  }

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          // insertRange, scoped to columns A:H, not insertDimension: a plain
          // row-dimension insert shifts every column, including the J:K
          // summary panel sitting in those same row positions, leaving an
          // empty gap there and misaligning it a little more on every lead.
          insertRange: {
            range: {
              sheetId,
              startRowIndex: 1,
              endRowIndex: 2,
              startColumnIndex: 0,
              endColumnIndex: HEADERS.length,
            },
            shiftDimension: "ROWS",
          },
        },
      ],
    },
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `'${tabName}'!A2:H2`,
    valueInputOption: "RAW",
    requestBody: { values: [row] },
  });

  await applyStatusDropdown(sheets, spreadsheetId, sheetId, 2);
}

export async function recordLead(lead: LeadRow): Promise<void> {
  const spreadsheetId = requireEnv("GOOGLE_SHEETS_SPREADSHEET_ID");
  const sheets = getSheetsClient();

  const tabs = await getExistingTabs(sheets, spreadsheetId);
  const companyTab = sanitizeTabName(lead.company);

  const [allLeadsSheetId, companySheetId] = await Promise.all([
    ensureTabExists(sheets, spreadsheetId, ALL_LEADS_TAB, tabs),
    ensureTabExists(sheets, spreadsheetId, companyTab, tabs),
  ]);

  const leadId = crypto.randomUUID();
  const row = [
    leadId,
    formatDateMMDDYY(new Date()),
    lead.fullName,
    lead.phone,
    lead.email,
    lead.company,
    STATUS_OPTIONS[0],
    lead.referralFriendName ? `Friend's name: "${lead.referralFriendName}"` : "",
  ];

  await Promise.all([
    insertRowAtTop(sheets, spreadsheetId, companyTab, companySheetId, row),
    insertRowAtTop(sheets, spreadsheetId, ALL_LEADS_TAB, allLeadsSheetId, row),
  ]);
}
