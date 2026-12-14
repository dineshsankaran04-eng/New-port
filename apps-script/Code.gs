/**
 * "Say hello" notes from Dinesh's portfolio → this Google Sheet.
 *
 * Each note the typewriter sends becomes a row: when it came, the sender's email (if they gave
 * one) and the message. Notes that look like they came from a bot are quietly dropped.
 *
 * Set up once (about five minutes):
 *   1. Make a new Google Sheet (any name, e.g. "Portfolio notes").
 *   2. In the sheet: Extensions → Apps Script. Delete what is there and paste this whole file. Save.
 *   3. Optional: put your address in NOTIFY_EMAIL below to get an email for every note.
 *   4. Deploy → New deployment → type "Web app".
 *        Execute as: Me
 *        Who has access: Anyone
 *      Deploy, allow the permissions Google asks for, and copy the "Web app" URL
 *      (it ends in /exec). That URL is what the website sends notes to.
 *   5. If you change this script later: Deploy → Manage deployments → edit (pencil) →
 *      Version: New version → Deploy. The URL stays the same.
 */

const SHEET_NAME = "Notes";
const NOTIFY_EMAIL = ""; // e.g. "you@gmail.com"; leave empty for no emails
const MAX_MESSAGE = 2000;
const MAX_PER_HOUR = 30; // a simple guard against floods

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

    // Bots: they fill the hidden "website" field, or send within a moment of the page opening.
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

    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["Received", "Email", "Message", "Page", "Browser"]);
      sheet.setFrozenRows(1);
      sheet.getRange("A1:E1").setFontWeight("bold");
      sheet.setColumnWidth(3, 480);
    }
    sheet.appendRow([new Date(), plain(email), plain(message), plain(String(body.page || "").slice(0, 300)), plain(String(body.ua || "").slice(0, 300))]);
    sheet.getRange(sheet.getLastRow(), 3).setWrap(true);

    if (NOTIFY_EMAIL) {
      const mail = {
        to: NOTIFY_EMAIL,
        subject: "A new note from your portfolio",
        body: message + "\n\n— " + (email || "no email given"),
      };
      if (email) mail.replyTo = email;
      MailApp.sendEmail(mail);
    }
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Opening the web app URL in a browser shows this: a quick check that it is live.
function doGet() {
  return json({ ok: true, note: "The portfolio's notes endpoint is running." });
}

// Text that starts like a formula is stored as plain text, so a note can never run in the sheet.
function plain(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
