// Paste this into the spreadsheet's Extensions > Apps Script > Code.gs.
// Keeps the Status and Notes columns in sync between the "All Leads" tab
// and each company's own tab: editing either one copies the value to the
// matching row (matched by the hidden Lead ID in column A) in the other.
//
// This is a simple onEdit trigger, so it needs no extra authorization and
// starts working as soon as it's saved — no separate trigger setup needed.

const ALL_LEADS_TAB = "All Leads";
const LEAD_ID_COL = 1;
const STATUS_COL = 7;
const NOTES_COL = 8;

function onEdit(e) {
  const range = e.range;
  const sheet = range.getSheet();
  const row = range.getRow();
  const col = range.getColumn();

  if (row === 1) return; // header row
  if (col !== STATUS_COL && col !== NOTES_COL) return;

  const leadId = sheet.getRange(row, LEAD_ID_COL).getValue();
  if (!leadId) return;

  const newValue = range.getValue();
  const ss = e.source;
  const sheetName = sheet.getName();

  const targetSheetNames =
    sheetName === ALL_LEADS_TAB
      ? ss
          .getSheets()
          .map((s) => s.getName())
          .filter((name) => name !== ALL_LEADS_TAB)
      : [ALL_LEADS_TAB];

  targetSheetNames.forEach((name) => {
    const targetSheet = ss.getSheetByName(name);
    if (!targetSheet) return;
    const targetRow = findRowByLeadId(targetSheet, leadId);
    if (targetRow) targetSheet.getRange(targetRow, col).setValue(newValue);
  });
}

function findRowByLeadId(sheet, leadId) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const ids = sheet.getRange(2, LEAD_ID_COL, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (ids[i][0] === leadId) return i + 2;
  }
  return null;
}
