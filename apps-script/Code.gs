/**
 * "Say hello" notes from Dinesh's portfolio → a Google Sheet.
 *
 * Each note the typewriter sends becomes a row: when it came, the sender's email (if they gave
 * one) and the message. Notes that look like they came from a bot are quietly dropped.
 *
 * SET UP / UPDATE
 *   1. Open your Google Sheet. Copy its ID from the address bar: the long part between
 *      /d/ and /edit, e.g. docs.google.com/spreadsheets/d/THIS_PART/edit
 *      and paste it into SHEET_ID below (between the quotes).
 *   2. Paste this whole file into the Apps Script editor (replacing what is there). Save.
 *   3. Optional: put your address in NOTIFY_EMAIL to get an email for every note.
 *   4. In the editor, pick the function "check" in the toolbar and press Run once.
 *      Allow the permissions Google asks for. It writes a test row to the sheet.
 *   5. Deploy → Manage deployments → pencil (edit) → Version: "New version" → Deploy.
 *      (First time: Deploy → New deployment → Web app; Execute as: Me; Who has access: Anyone.)
 *   6. Open the web app URL with ?test=1 on the end in a browser. It should say ok: true
 *      and a test row should appear in the sheet.
 */

const SHEET_ID = ""; // the ID of your Google Sheet (see step 1)
const SHEET_NAME = "Notes";
const NOTIFY_EMAIL = ""; // e.g. "you@gmail.com"; leave empty for no emails
const MAX_MESSAGE = 2000;
const MAX_PER_HOUR = 30; // a simple guard against floods

function book() {
  const b = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!b) throw new Error("No sheet: put your Google Sheet's ID in SHEET_ID at the top of the script.");
  return b;
}

function save(row) {
  const b = book();
  const sheet = b.getSheetByName(SHEET_NAME) || b.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Received", "Email", "Message", "Page", "Browser"]);
    sheet.setFrozenRows(1);
    sheet.getRange("A1:E1").setFontWeight("bold");
    sheet.setColumnWidth(3, 480);
  }
  sheet.appendRow(row.map((v) => (typeof v === "string" ? plain(v) : v)));
  sheet.getRange(sheet.getLastRow(), 3).setWrap(true);
  return b.getName();
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    let body = {};
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    } catch (err) {
      return json({ ok: false, error: "bad request" });
    }

    // Bots: they fill the hidden "website" field, or send within a moment of opening the typewriter.
    // They are told "ok" so they don't try again, and nothing is saved.
    if (body.website || Number(body.elapsed || 0) < 2500) return json({ ok: true });

    const message = String(body.message || "").trim().slice(0, MAX_MESSAGE);
    const email = String(body.email || "").trim().slice(0, 200);
    if (!message) return json({ ok: false, error: "empty" });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "email" });

    const cache = CacheService.getScriptCache();
    const count = Number(cache.get("count") || 0);
    if (count >= MAX_PER_HOUR) return json({ ok: false, error: "busy" });
    cache.put("count", String(count + 1), 3600);

    save([new Date(), email, message, String(body.page || "").slice(0, 300), String(body.ua || "").slice(0, 300)]);

    if (NOTIFY_EMAIL) {
      const mail = {
        to: NOTIFY_EMAIL,
        subject: "A new note from your portfolio",
        body: message + "\n\n— " + (email || "no email given"),
      };
      if (email) mail.replyTo = email;
      try {
        MailApp.sendEmail(mail);
      } catch (err) {
        // the note is saved even if the email can't go
      }
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

// Open the web app URL in a browser to check it is live; add ?test=1 to write a test row.
function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.test) {
      const name = save([new Date(), "", "Test note from the web app URL", "?test=1", ""]);
      return json({ ok: true, wrote: "a test row", sheet: name, tab: SHEET_NAME });
    }
    return json({ ok: true, note: "The notes endpoint is running.", sheet: book().getName() });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// Run this once from the editor (it asks for permissions) — it writes a test row.
function check() {
  const name = save([new Date(), "", "Test note from the editor", "", ""]);
  Logger.log("Saved a test row in: " + name + " / " + SHEET_NAME);
}

// Text that starts like a formula is stored as plain text, so a note can never run in the sheet.
function plain(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
