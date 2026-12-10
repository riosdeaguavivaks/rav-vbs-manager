/** @OnlyCurrentDoc */

const VBS_HEADERS = ["ID", "Fecha de registro", "Nombre del niño", "Edad", "Talla de camisa"];
const VBS_DETAILS = [
  ["birth_date", "Fecha de nacimiento"],
  ["gender", "Sexo"],
  ["address", "Dirección"],
  ["allergies", "¿Alergias?"],
  ["allergies_detail", "Detalle de alergias"],
  ["medications", "¿Toma medicamentos?"],
  ["medications_detail", "Detalle de medicamentos"],
  ["medical_condition", "¿Condición médica?"],
  ["medical_condition_detail", "Detalle de condición médica"],
  ["guardian_name", "Padre, madre o tutor"],
  ["relationship", "Relación con el niño"],
  ["guardian_phone", "Teléfono principal"],
  ["emergency_name", "Contacto de emergencia"],
  ["emergency_phone", "Teléfono de emergencia"]
];
const VBS_TAB = "Inscripciones";
const VBS_PAGE_SIZE = 300;

function instalarVbs() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("Abre Apps Script desde tu hoja de Google Sheets.");
  spreadsheet.setSpreadsheetTimeZone("America/Chicago");
  sincronizarVbs();

  const alreadyInstalled = ScriptApp.getProjectTriggers().some((trigger) =>
    trigger.getHandlerFunction() === "sincronizarVbs"
  );
  if (!alreadyInstalled) {
    ScriptApp.newTrigger("sincronizarVbs").timeBased().everyMinutes(5).create();
  }
}

function sincronizarVbs() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty("VBS_SYNC_TOKEN");
    const key = props.getProperty("VBS_PUBLISHABLE_KEY");
    if (!token || !key) {
      throw new Error("Agrega VBS_SYNC_TOKEN y VBS_PUBLISHABLE_KEY en las propiedades de Apps Script.");
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) throw new Error("Abre Apps Script desde la hoja RAV VBS.");
    let tab = spreadsheet.getSheetByName(VBS_TAB);
    if (!tab) {
      tab = spreadsheet.getSheets().find((sheet) =>
        JSON.stringify(sheet.getRange(1, 1, 1, VBS_HEADERS.length).getValues()[0]) === JSON.stringify(VBS_HEADERS)
      );
      if (tab) tab.setName(VBS_TAB);
      else tab = spreadsheet.insertSheet(VBS_TAB);
    }
    if (!tab.getLastRow()) {
      tab.getRange(1, 1, 1, VBS_HEADERS.length).setValues([VBS_HEADERS]);
    }
    if (!tab.getFrozenRows()) {
      tab.getRange(1, 1, 1, VBS_HEADERS.length).setFontWeight("bold");
      tab.setFrozenRows(1);
      tab.setColumnWidth(1, 275);
      tab.setColumnWidth(2, 175);
      tab.setColumnWidth(3, 240);
    }
    if (JSON.stringify(tab.getRange(1, 1, 1, VBS_HEADERS.length).getValues()[0]) !== JSON.stringify(VBS_HEADERS)) {
      throw new Error("Conserva los encabezados de A1:E1 en la pestaña Inscripciones.");
    }

    const detailsStart = VBS_HEADERS.length + 1;
    const detailCount = VBS_DETAILS.length;
    vbsPrepareDetailColumns_(tab, detailsStart);

    const rowCount = tab.getLastRow();
    const ids = rowCount > 1 ? tab.getRange(2, 1, rowCount - 1, 1).getValues().flat() : [];
    const existing = new Map(ids.map((id, index) => [id, index]));
    const current = ids.length ? tab.getRange(2, detailsStart, ids.length, detailCount).getValues() : [];
    const updates = [];
    const rows = [];
    let page;
    let cursor = null;
    do {
      page = vbsReadPage_(token, key, cursor);
      for (const item of page) {
        const details = VBS_DETAILS.map(([field]) => vbsDisplayDetail_(field, item[field]));
        const index = existing.get(item.id);
        if (index === undefined) {
          rows.push([item.id, new Date(item.submitted_at), vbsSafeText_(item.child_name), item.age, vbsSafeText_(item.shirt), ...details.map(vbsLiteralText_)]);
        } else if (details.some((value, col) => String(current[index][col]) !== value)) {
          updates.push([index + 2, details.map(vbsLiteralText_)]);
        }
      }
      if (page.length) cursor = page[page.length - 1].id;
    } while (page.length === VBS_PAGE_SIZE);

    for (const [row, details] of updates) {
      tab.getRange(row, detailsStart, 1, detailCount).setNumberFormat("@").setValues([details]);
    }
    if (rows.length) {
      rows.sort((a, b) => a[1] - b[1]);
      const start = tab.getLastRow() + 1;
      const missingRows = start + rows.length - 1 - tab.getMaxRows();
      if (missingRows > 0) tab.insertRowsAfter(tab.getMaxRows(), missingRows);
      tab.getRange(start, detailsStart, rows.length, detailCount).setNumberFormat("@");
      tab.getRange(start, 1, rows.length, VBS_HEADERS.length + detailCount).setValues(rows);
      tab.getRange(start, 2, rows.length, 1).setNumberFormat("mmm d, yyyy h:mm AM/PM");
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function vbsPrepareDetailColumns_(tab, start) {
  const headers = VBS_DETAILS.map(([, heading]) => heading);
  const end = start + headers.length - 1;
  const missing = end - tab.getMaxColumns();
  if (missing > 0) tab.insertColumnsAfter(tab.getMaxColumns(), missing);

  const current = tab.getRange(1, start, 1, headers.length).getValues()[0];
  if (headers.every((heading, index) => current[index] === heading)) return;
  if (tab.getLastColumn() >= start) tab.insertColumnsBefore(start, headers.length);
  tab.getRange(1, start, 1, headers.length).setValues([headers]).setFontWeight("bold");
}

function vbsDisplayDetail_(field, value) {
  if (value == null || value === "") return "";
  if (["allergies", "medications", "medical_condition"].includes(field)) {
    return ({ yes: "Sí", no: "No" })[value] || String(value);
  }
  if (field === "gender") return ({ male: "Masculino", female: "Femenino" })[value] || String(value);
  return String(value);
}

function vbsLiteralText_(value) {
  return value === "" ? "" : "'" + value;
}

function vbsReadPage_(token, key, cursor) {
  const response = UrlFetchApp.fetch("https://kwpyoewmfbvrrbgwivmr.supabase.co/rest/v1/rpc/vbs_2027_sheet_details", {
    method: "post",
    contentType: "application/json",
    headers: { apikey: key },
    payload: JSON.stringify({ sync_token: token, after_id: cursor }),
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) {
    throw new Error("Supabase devolvió HTTP " + response.getResponseCode() + ". Revisa la función SQL y las propiedades.");
  }
  return JSON.parse(response.getContentText());
}

function vbsSafeText_(value) {
  const text = String(value ?? "");
  return /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
}
