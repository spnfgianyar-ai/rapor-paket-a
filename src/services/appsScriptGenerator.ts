import JSZip from 'jszip';
import { AppDatabase, DRIVE_FOLDERS, SHEET_NAMES } from '../types';

export interface AppsScriptFiles {
  codeGs: string;
  driveArchiveGs: string;
  indexHtml: string;
  appsScriptJson: string;
}

export function generateAppsScriptPackage(db: AppDatabase): AppsScriptFiles {
  const spreadsheetId = db.settings.spreadsheetId || 'MASUKKAN_ID_GOOGLE_SPREADSHEET_ANDA';
  const rootFolderId = db.settings.driveRootFolderId || 'MASUKKAN_ID_FOLDER_ROOT_DRIVE_ANDA';
  const institutionName = db.institution.name || 'UPTD SPNF SKB Kabupaten Gianyar';

  const sheetsArrayLiteral = JSON.stringify(SHEET_NAMES, null, 2);
  const foldersArrayLiteral = JSON.stringify(
    DRIVE_FOLDERS.map((f) => f.key),
    null,
    2
  );

  const codeGs = `/**
 * E-Rapor Pendidikan Kesetaraan Paket A — ${institutionName}
 * Backend Google Apps Script (27 Sheet & 7 Folder Google Drive)
 * Zona Waktu: Asia/Makassar (WITA)
 */

const CONFIG = {
  SPREADSHEET_ID: '${spreadsheetId}',
  ROOT_FOLDER_ID: '${rootFolderId}',
  TIMEZONE: 'Asia/Makassar',
  INSTITUTION_NAME: '${institutionName.replace(/'/g, "\\'")}',
};

const REQUIRED_SHEETS = ${sheetsArrayLiteral};

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('E-Rapor Paket A — ' + CONFIG.INSTITUTION_NAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action || 'ping';

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        spreadsheetId: CONFIG.SPREADSHEET_ID,
        rootFolderId: CONFIG.ROOT_FOLDER_ID,
        timestampWita: formatWitaNow(),
      });
    }

    if (action === 'ensureStructure') {
      const ss = ensure27Sheets();
      const driveInfo = ensure7DriveFolders();
      return jsonResponse({
        ok: true,
        spreadsheetUrl: ss.getUrl(),
        sheetsCount: ss.getSheets().length,
        driveInfo: driveInfo,
      });
    }

    if (action === 'pullAll') {
      const data = readAllSheets();
      return jsonResponse({ ok: true, data: data, timestampWita: formatWitaNow() });
    }

    if (action === 'pushSheet' && body.sheetName && Array.isArray(body.rows)) {
      writeSheetRows(body.sheetName, body.rows);
      return jsonResponse({ ok: true, sheetName: body.sheetName, count: body.rows.length });
    }

    return jsonResponse({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.toString() });
  }
}

function getSpreadsheet() {
  if (!CONFIG.SPREADSHEET_ID || CONFIG.SPREADSHEET_ID.indexOf('MASUKKAN_') === 0) {
    throw new Error('SPREADSHEET_ID belum ditautkan pada CONFIG.');
  }
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function ensure27Sheets() {
  const ss = getSpreadsheet();
  REQUIRED_SHEETS.forEach(function (name) {
    if (!ss.getSheetByName(name)) {
      const sheet = ss.insertSheet(name);
      sheet.setFrozenRows(1);
    }
  });
  return ss;
}

function readAllSheets() {
  const ss = ensure27Sheets();
  const result = {};
  REQUIRED_SHEETS.forEach(function (name) {
    const sheet = ss.getSheetByName(name);
    const values = sheet.getDataRange().getValues();
    result[name] = values;
  });
  return result;
}

function writeSheetRows(sheetName, rows) {
  const ss = ensure27Sheets();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet tidak ditemukan: ' + sheetName);
  sheet.clearContents();
  if (rows.length > 0) {
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  }
}

function formatWitaNow() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd MMM yyyy HH:mm:ss') + ' WITA';
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
`;

  const driveArchiveGs = `/**
 * Manajemen 7 Folder Google Drive (E-RAPOR SKB GIANYAR)
 */

const SUBFOLDER_NAMES = ${foldersArrayLiteral};

function getOrCreateRootFolder() {
  if (CONFIG.ROOT_FOLDER_ID && CONFIG.ROOT_FOLDER_ID.indexOf('MASUKKAN_') !== 0) {
    try {
      return DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);
    } catch (e) {}
  }
  const existing = DriveApp.getFoldersByName('E-RAPOR SKB GIANYAR');
  if (existing.hasNext()) {
    return existing.next();
  }
  return DriveApp.createFolder('E-RAPOR SKB GIANYAR');
}

function getOrCreateSubfolder(parentFolder, folderName) {
  const iter = parentFolder.getFoldersByName(folderName);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(folderName);
}

function ensure7DriveFolders() {
  const root = getOrCreateRootFolder();
  const map = {};
  SUBFOLDER_NAMES.forEach(function (name) {
    const sub = getOrCreateSubfolder(root, name);
    map[name] = sub.getId();
  });
  return {
    rootFolderId: root.getId(),
    rootUrl: root.getUrl(),
    folders: map,
  };
}

function archiveRaporPdfBase64(academicYearLabel, semester, fileName, base64Data) {
  const root = getOrCreateRootFolder();
  const baseRaporFolder = getOrCreateSubfolder(root, '06_Arsip_Rapor_PDF');
  const yearFolder = getOrCreateSubfolder(baseRaporFolder, 'TA_' + academicYearLabel.replace(/\\//g, '-'));
  const semFolder = getOrCreateSubfolder(yearFolder, 'Semester_' + semester);

  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, 'application/pdf', fileName);
  const file = semFolder.createFile(blob);

  return {
    id: file.getId(),
    name: file.getName(),
    url: file.getUrl(),
    createdAt: formatWitaNow(),
  };
}
`;

  const indexHtml = `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Portal Apps Script E-Rapor Paket A — ${institutionName}</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; padding: 32px; background: #f8fafc; color: #0f172a; }
      .card { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { color: #475569; font-size: 14px; line-height: 1.6; }
      code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
      .btn { background: #0f5257; color: #fff; border: none; padding: 10px 16px; border-radius: 8px; cursor: pointer; font-weight: 600; }
      pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 12px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Layanan Google Apps Script — ${institutionName}</h1>
      <p>ID Spreadsheet Tertaut: <code><?= CONFIG.SPREADSHEET_ID ?></code></p>
      <p>ID Root Folder Drive: <code><?= CONFIG.ROOT_FOLDER_ID ?></code></p>
      <button class="btn" onclick="checkStructure()">Verifikasi 27 Sheet &amp; 7 Folder Drive</button>
      <pre id="out">Siap menjalankan verifikasi...</pre>
    </div>
    <script>
      function checkStructure() {
        document.getElementById('out').textContent = 'Memeriksa struktur...';
        google.script.run
          .withSuccessHandler(function (res) {
            document.getElementById('out').textContent = JSON.stringify(res, null, 2);
          })
          .withFailureHandler(function (err) {
            document.getElementById('out').textContent = 'Error: ' + err.message;
          })
          .ensure7DriveFolders();
      }
    </script>
  </body>
</html>
`;

  const appsScriptJson = JSON.stringify(
    {
      timeZone: 'Asia/Makassar',
      dependencies: {},
      exceptionLogging: 'STACKDRIVER',
      runtimeVersion: 'V8',
      webapp: {
        executeAs: 'USER_DEPLOYING',
        access: 'ANYONE_ANONYMOUS',
      },
      oauthScopes: [
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/script.external_request',
      ],
    },
    null,
    2
  );

  return { codeGs, driveArchiveGs, indexHtml, appsScriptJson };
}

export async function downloadAppsScriptZip(db: AppDatabase): Promise<Blob> {
  const files = generateAppsScriptPackage(db);
  const zip = new JSZip();
  zip.file('Code.gs', files.codeGs);
  zip.file('DriveArchive.gs', files.driveArchiveGs);
  zip.file('Index.html', files.indexHtml);
  zip.file('appsscript.json', files.appsScriptJson);
  zip.file(
    'README_INSTALASI.txt',
    [
      'PANDUAN INSTALASI PAKET GOOGLE APPS SCRIPT E-RAPOR PAKET A',
      'UPTD SPNF SKB Kabupaten Gianyar',
      '',
      '1. Buka https://script.google.com dan buat Proyek Baru.',
      '2. Salin isi Code.gs, DriveArchive.gs, Index.html, dan appsscript.json (tampilkan file manifes di Pengaturan Proyek).',
      '3. Pastikan CONFIG.SPREADSHEET_ID sudah sesuai dengan Google Spreadsheet 27 sheet Anda.',
      '4. Jalankan fungsi ensure27Sheets() dan ensure7DriveFolders() sekali untuk otorisasi.',
      '5. Klik Terapkan -> Deployment Baru -> Aplikasi Web -> Salin URL Web App ke menu Pengaturan Workspace di aplikasi E-Rapor.',
    ].join('\n')
  );
  return zip.generateAsync({ type: 'blob' });
}
