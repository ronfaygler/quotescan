import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { google } from "googleapis";
import type { LeadRow } from "@/lib/google-sheets";

const getSpreadsheetMock = vi.fn();
const batchUpdateMock = vi.fn();
const valuesAppendMock = vi.fn();
const valuesUpdateMock = vi.fn();

vi.mock("googleapis", () => ({
  google: {
    auth: {
      JWT: vi.fn().mockImplementation(function JWT(this: unknown) {}),
    },
    sheets: vi.fn().mockImplementation(() => ({
      spreadsheets: {
        get: getSpreadsheetMock,
        batchUpdate: batchUpdateMock,
        values: {
          append: valuesAppendMock,
          update: valuesUpdateMock,
        },
      },
    })),
  },
}));

const lead: LeadRow = {
  fullName: "Jane Doe",
  phone: "(555) 123-4567",
  email: "jane@example.com",
  company: "Joe's Auto Repair",
};

function appendResultFor(range: string) {
  // range looks like "'Tab Name'!A:H" -> pretend the row landed at row 2
  const tabName = range.slice(1, range.indexOf("'!", 1));
  return { data: { updates: { updatedRange: `'${tabName}'!A2:H2` } } };
}

describe("recordLead", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "svc@example.iam.gserviceaccount.com";
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY = "fake-key";
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID = "sheet-123";

    getSpreadsheetMock.mockReset().mockResolvedValue({
      data: { sheets: [{ properties: { title: "Sheet1", sheetId: 0 } }] },
    });
    batchUpdateMock.mockReset().mockResolvedValue({
      data: { replies: [{ addSheet: { properties: { sheetId: 42 } } }] },
    });
    valuesAppendMock.mockReset().mockImplementation(async (req) =>
      appendResultFor(req.range)
    );
    valuesUpdateMock.mockReset().mockResolvedValue({});
    vi.spyOn(crypto, "randomUUID").mockReturnValue(
      "11111111-1111-1111-1111-111111111111"
    );
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 7)); // Nov 7, 2026
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // gaxios (used by googleapis/google-auth-library) falls back to importing
  // `node-fetch` whenever `typeof window === "undefined"` -- true in the
  // Cloudflare Workers runtime. That fallback's gzip auto-decompression
  // doesn't work there, so Google's (gzip-compressed) responses came back
  // as raw compressed bytes, corrupting every Sheets API call in
  // production. Passing the native global `fetch` as the JWT client's
  // transporter fetch implementation makes gaxios use it directly instead.
  it("configures the JWT auth client to use the native fetch implementation", async () => {
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    expect(google.auth.JWT).toHaveBeenCalledWith(
      expect.objectContaining({
        transporterOptions: expect.objectContaining({
          fetchImplementation: fetch,
        }),
      })
    );
  });

  it("throws when required env vars are missing", async () => {
    delete process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
    const { recordLead } = await import("./google-sheets");

    await expect(recordLead(lead)).rejects.toThrow(/GOOGLE_SHEETS_SPREADSHEET_ID/);
  });

  it("creates the All Leads tab and the company tab when neither exists yet", async () => {
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    const addSheetCalls = batchUpdateMock.mock.calls.filter(
      (call) => call[0].requestBody.requests[0].addSheet
    );
    const addedTitles = addSheetCalls.map(
      (call) => call[0].requestBody.requests[0].addSheet.properties.title
    );
    expect(addedTitles).toContain("All Leads");
    expect(addedTitles).toContain("Joe's Auto Repair");
  });

  it("does not recreate a tab that already exists", async () => {
    getSpreadsheetMock.mockResolvedValue({
      data: {
        sheets: [
          { properties: { title: "All Leads", sheetId: 100 } },
          { properties: { title: "Joe's Auto Repair", sheetId: 200 } },
        ],
      },
    });
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    const addSheetCalls = batchUpdateMock.mock.calls.filter(
      (call) => call[0].requestBody.requests[0].addSheet
    );
    expect(addSheetCalls).toHaveLength(0);
  });

  it("inserts the same lead row (status defaulted, notes blank) as row 2, right after the header, in both the company tab and the All Leads tab", async () => {
    getSpreadsheetMock.mockResolvedValue({
      data: {
        sheets: [
          { properties: { title: "All Leads", sheetId: 100 } },
          { properties: { title: "Joe's Auto Repair", sheetId: 200 } },
        ],
      },
    });
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    expect(valuesAppendMock).not.toHaveBeenCalled();

    // insertRange, scoped to columns A:H, not insertDimension: a plain
    // row-dimension insert shifts every column, including the J:K summary
    // panel sitting in those same row positions, misaligning it a little
    // more on every single lead.
    const insertRequests = batchUpdateMock.mock.calls
      .map((call) => call[0].requestBody.requests[0].insertRange)
      .filter(Boolean);
    expect(insertRequests).toContainEqual({
      range: { sheetId: 100, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 8 },
      shiftDimension: "ROWS",
    });
    expect(insertRequests).toContainEqual({
      range: { sheetId: 200, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 8 },
      shiftDimension: "ROWS",
    });

    expect(valuesUpdateMock).toHaveBeenCalledTimes(2);
    const ranges = valuesUpdateMock.mock.calls.map((call) => call[0].range);
    expect(ranges).toContain("'All Leads'!A2:H2");
    expect(ranges).toContain("'Joe's Auto Repair'!A2:H2");

    const expectedRow = [
      "11111111-1111-1111-1111-111111111111",
      "11/07/26",
      "Jane Doe",
      "(555) 123-4567",
      "jane@example.com",
      "Joe's Auto Repair",
      "pending",
      "",
    ];
    for (const call of valuesUpdateMock.mock.calls) {
      expect(call[0].requestBody.values).toEqual([expectedRow]);
    }
  });

  it("puts the referring friend's name in the Notes column when the lead was referred by a friend", async () => {
    getSpreadsheetMock.mockResolvedValue({
      data: { sheets: [{ properties: { title: "All Leads", sheetId: 100 } }] },
    });
    const { recordLead } = await import("./google-sheets");

    await recordLead({ ...lead, referralFriendName: "John Smith" });

    const dataRowCalls = valuesUpdateMock.mock.calls.filter((call) =>
      call[0].range.endsWith("!A2:H2")
    );
    expect(dataRowCalls.length).toBeGreaterThan(0);
    for (const call of dataRowCalls) {
      expect(call[0].requestBody.values[0][7]).toBe(`Friend's name: "John Smith"`);
    }
  });

  it("sanitizes company names that contain characters Sheets tab titles disallow", async () => {
    getSpreadsheetMock.mockResolvedValue({
      data: { sheets: [{ properties: { title: "All Leads", sheetId: 100 } }] },
    });
    const { recordLead } = await import("./google-sheets");

    await recordLead({ ...lead, company: "A/B:Shop?*[Great]" });

    const call = valuesUpdateMock.mock.calls.find(
      (c) => c[0].range.endsWith("!A2:H2") && c[0].range !== "'All Leads'!A2:H2"
    );
    expect(call?.[0].range).toBe("'A-B-Shop---Great-'!A2:H2");
  });

  it("adds the submission date, formatted mm/dd/yy, right after the Lead ID", async () => {
    getSpreadsheetMock.mockResolvedValue({
      data: { sheets: [{ properties: { title: "All Leads", sheetId: 100 } }] },
    });
    vi.setSystemTime(new Date(2026, 0, 3)); // Jan 3, 2026
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    const call = valuesUpdateMock.mock.calls.find(
      (c) => c[0].range === "'All Leads'!A2:H2"
    );
    expect(call?.[0].requestBody.values[0][1]).toBe("01/03/26");
  });

  it("applies the Status dropdown to row 2 right after inserting it, in both tabs, even when the tabs already existed", async () => {
    getSpreadsheetMock.mockResolvedValue({
      data: {
        sheets: [
          { properties: { title: "All Leads", sheetId: 100 } },
          { properties: { title: "Joe's Auto Repair", sheetId: 200 } },
        ],
      },
    });
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    // No tabs were created, so every setDataValidation call here is the
    // per-row one applied right after the insert.
    const validationRanges = batchUpdateMock.mock.calls
      .filter((call) => call[0].requestBody.requests[0].setDataValidation)
      .map((call) => call[0].requestBody.requests[0].setDataValidation.range);

    expect(validationRanges).toContainEqual({
      sheetId: 100,
      startRowIndex: 1,
      endRowIndex: 2,
      startColumnIndex: 6,
      endColumnIndex: 7,
    });
    expect(validationRanges).toContainEqual({
      sheetId: 200,
      startRowIndex: 1,
      endRowIndex: 2,
      startColumnIndex: 6,
      endColumnIndex: 7,
    });
  });

  it("writes a summary panel with Pending/Quoted/Sold/Cancelled/All counts when creating a tab", async () => {
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    const summaryCall = valuesUpdateMock.mock.calls.find((call) =>
      call[0].range.includes("J1:K")
    );
    expect(summaryCall?.[0].requestBody.values).toEqual([
      ["Pending", '=COUNTIF(G:G,"pending")'],
      ["Quoted", '=COUNTIF(G:G,"quoted")'],
      ["Sold", '=COUNTIF(G:G,"sold")'],
      ["Cancelled", '=COUNTIF(G:G,"cancelled")'],
      ["All", "=COUNTA(A2:A)"],
    ]);
  });

  it("sets up a filter over the header and data columns when creating a tab, so the sheet UI can filter by Status", async () => {
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    const filterCalls = batchUpdateMock.mock.calls.filter(
      (call) => call[0].requestBody.requests[0].setBasicFilter
    );
    expect(filterCalls.length).toBeGreaterThan(0);

    const { range } = filterCalls[0][0].requestBody.requests[0].setBasicFilter.filter;
    expect(range).toEqual({
      sheetId: 42,
      startRowIndex: 0,
      startColumnIndex: 0,
      endColumnIndex: 8,
    });
  });

  it("colors each Status cell by its value, and colors the matching summary count cell the same way", async () => {
    const { recordLead } = await import("./google-sheets");

    await recordLead(lead);

    const allRequests = batchUpdateMock.mock.calls.flatMap(
      (call) => call[0].requestBody.requests
    );

    const formatRules = allRequests.filter((r) => r.addConditionalFormatRule);
    const colorByStatus = new Map(
      formatRules.map((r) => {
        const rule = r.addConditionalFormatRule.rule;
        return [
          rule.booleanRule.condition.values[0].userEnteredValue,
          rule.booleanRule.format.backgroundColor,
        ];
      })
    );
    expect([...colorByStatus.keys()].sort()).toEqual([
      "cancelled",
      "pending",
      "quoted",
      "sold",
    ]);
    for (const rule of formatRules) {
      expect(rule.addConditionalFormatRule.rule.ranges[0]).toEqual({
        sheetId: 42,
        startRowIndex: 1,
        startColumnIndex: 6,
        endColumnIndex: 7,
      });
    }

    const summaryColorCells = allRequests
      .filter((r) => r.repeatCell?.range.startColumnIndex === 9)
      .map((r) => ({
        row: r.repeatCell.range.startRowIndex,
        endColumnIndex: r.repeatCell.range.endColumnIndex,
        color: r.repeatCell.cell.userEnteredFormat.backgroundColor,
      }));
    // Both the company tab and the All Leads tab were created, so each
    // expected pairing shows up once per tab.
    expect(summaryColorCells).toEqual(
      expect.arrayContaining([
        { row: 0, endColumnIndex: 11, color: colorByStatus.get("pending") },
        { row: 1, endColumnIndex: 11, color: colorByStatus.get("quoted") },
        { row: 2, endColumnIndex: 11, color: colorByStatus.get("sold") },
        { row: 3, endColumnIndex: 11, color: colorByStatus.get("cancelled") },
      ])
    );
    expect(summaryColorCells).toHaveLength(8);
  });
});
