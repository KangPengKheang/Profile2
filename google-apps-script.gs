const SPREADSHEET_ID = "17Kr7sctmgeXYmwI-BOz_Uk3MK-zCnPRyKQFed3c8fLw";
const DATA_SHEET_NAME = "Data";
const TARGET_SHEET_NAME = "Target";

function sheetToJson(spreadsheet, sheetName) {
  const sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    throw new Error(`Sheet tab not found: ${sheetName}`);
  }

  const values = sheet.getDataRange().getDisplayValues();

  if (!values || values.length === 0) {
    return [];
  }

  const headers = values[0].map((header) => String(header).trim());

  return values
    .slice(1)
    .filter((row) => row.some((cell) => String(cell).trim() !== ""))
    .map((row) => {
      const item = {};

      headers.forEach((header, index) => {
        item[header] = row[index] || "";
      });

      return item;
    });
}

function doGet() {
  try {
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);

    const result = {
      ok: true,
      updatedAt: new Date().toISOString(),
      data: sheetToJson(spreadsheet, DATA_SHEET_NAME),
      target: sheetToJson(spreadsheet, TARGET_SHEET_NAME),
    };

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    const result = {
      ok: false,
      message: error.message,
    };

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
