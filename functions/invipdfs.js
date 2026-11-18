/**
 * functions/invipdfs.js
 * Drive export helpers for MSI (Shared Drive compatible)
 */

const { google } = require("googleapis");
const stream = require("stream");

// HostPdfs folder (inside your Shared drive)
const HOST_PDFS_FOLDER_ID = "1YhTvzp-TVh4UoQBP9x5HYb2p4E8iYbv0";
const HOST_PDFS_SAMPLE_ID = "14uYF4zhJVuMmsL8rMDkGmES-XkKQ3Z2A";




async function uploadPdfToTicketFolder(drive, ticketFolderId, filename, pdfBuffer) {
  if (!ticketFolderId) throw new Error("uploadPdfToTicketFolder: ticketFolderId is required");
  if (!filename) throw new Error("uploadPdfToTicketFolder: filename is required");
  if (!pdfBuffer || !Buffer.isBuffer(pdfBuffer)) {
    throw new Error("uploadPdfToTicketFolder: pdfBuffer must be a Buffer");
  }

  const bodyStream = stream.Readable.from(pdfBuffer);

  const createRes = await drive.files.create({
    supportsAllDrives: true,
    requestBody: {
      name: filename,
      parents: [ticketFolderId],
      mimeType: "application/pdf",
    },
    media: {
      mimeType: "application/pdf",
      body: bodyStream,
    },
    fields: "id,name,webViewLink,webContentLink",
  });

  return createRes.data;
}

//use the raw guestName for content (Slides placeholders etc.)
//use safeFilePart(guestName) only for filename
//keep your existing _pXX convention

function safeFilePart(input, fallback = "General_Invitation") {
  let s = String(input ?? "").normalize("NFKC").trim();

  s = s
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/[\/\\?%*:|"<>]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[.\s]+|[.\s]+$/g, "");

  if (s.length > 60) s = s.slice(0, 60);
  return s || fallback;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

// exported
function buildPdfFilename(ticketIdSafe, guestNameRaw, partNumber) {
  const guestSafe = safeFilePart(guestNameRaw);
  const p = pad2(partNumber);
  return `${guestSafe}_${ticketIdSafe}_p${p}.pdf`;
}

module.exports = { buildPdfFilename };


/**
 * Create a Drive client using a service account credential object.
 * NOTE: For Shared Drive access, the service account must be granted access
 * (you already set it as Contributor to HostPdfs).
 */
function getDriveClient(serviceAccountCredentials) {
  const auth = new google.auth.GoogleAuth({
    credentials: serviceAccountCredentials,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  return google.drive({ version: "v3", auth });
}

/**
 * Idempotently ensure a folder named ticketId exists under HostPdfs.
 * Returns: { id, name, webViewLink }
 */
async function ensureTicketFolder(drive, ticketId) {
  const safeTicketId = String(ticketId || "").trim();
  if (!safeTicketId) throw new Error("ensureTicketFolder: ticketId is required");

  const q = [
    `'${HOST_PDFS_FOLDER_ID}' in parents`,
    `name='${escapeDriveQueryLiteral(safeTicketId)}'`,
    `mimeType='application/vnd.google-apps.folder'`,
    "trashed=false",
  ].join(" and ");

  const listRes = await drive.files.list({
    q,
    fields: "files(id,name,webViewLink)",
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
    corpora: "allDrives",
  });

  const existing = (listRes.data.files || [])[0];
  if (existing) return existing;

  const createRes = await drive.files.create({
    supportsAllDrives: true,
    requestBody: {
      name: safeTicketId,
      mimeType: "application/vnd.google-apps.folder",
      parents: [HOST_PDFS_FOLDER_ID],
    },
    fields: "id,name,webViewLink",
  });

  return createRes.data;
}


async function uploadPdfToFolder(drive, folderId, filename, pdfBuffer) {
  return uploadPdfToTicketFolder(drive, folderId, filename, pdfBuffer);
}



/**
 * Upload a PDF buffer into a Drive folder.
 * Returns: { id, name, webViewLink, webContentLink }
 */
async function uploadOrUpdatePdfInFolder(drive, folderId, filename, pdfBuffer) {
  if (!folderId) throw new Error("uploadOrUpdatePdfInFolder: folderId is required");
  if (!filename) throw new Error("uploadOrUpdatePdfInFolder: filename is required");
  if (!pdfBuffer || !Buffer.isBuffer(pdfBuffer)) {
    throw new Error("uploadOrUpdatePdfInFolder: pdfBuffer must be a Buffer");
  }

  // Find existing files with the exact same name in this folder
  const matches = await findFilesByExactNameInFolder(drive, folderId, filename);

  // If at least one exists, update the first one (overwrite content)
  if (matches.length > 0) {
    const keepId = matches[0].id;

    const bodyStream = stream.Readable.from(pdfBuffer);

    const updateRes = await drive.files.update({
      fileId: keepId,
      supportsAllDrives: true,
      media: {
        mimeType: "application/pdf",
        body: bodyStream,
      },
      fields: "id,name,webViewLink,webContentLink",
    });

    // Optional cleanup: delete any extra duplicates beyond the first
    if (matches.length > 1) {
      try {
        await deleteFilesByIds(drive, matches.slice(1).map(f => f.id));
      } catch (e) {
        console.warn("[uploadOrUpdatePdfInFolder] duplicate cleanup skipped:", e?.message || e);
      }
    }

    return updateRes.data;
  }

  // Otherwise create new
  return await uploadPdfToTicketFolder(drive, folderId, filename, pdfBuffer);
}





/**
 * Share the ticket folder with the host.
 * For non-Google emails, visitor sharing must be enabled (which you did).
 */
async function shareTicketFolderWithHost(drive, folderId, ownerEmail, role = "reader") {
  if (!folderId) throw new Error("shareTicketFolderWithHost: folderId is required");
  if (!ownerEmail) return;

  await drive.permissions.create({
    fileId: folderId,
    supportsAllDrives: true,
    sendNotificationEmail: true,
    requestBody: {
      type: "user",
      role, // reader | writer
      emailAddress: ownerEmail,
    },
  });
}

/**
 * Host-friendly naming:
 * <InviteeName>__<ticketId>__pXX.pdf
 */
function buildPdfFilename(ticketId, inviteeName, index1Based) {
  const safeTicketId = sanitizeFilename(ticketId || "TICKET");
  const safeName = sanitizeFilename(inviteeName || "General Invitation");
  const p = String(index1Based || 1).padStart(2, "0");
  return `${safeName}__${safeTicketId}__p${p}.pdf`;
}

function sanitizeFilename(value) {
  return String(value)
    .trim()
    .replace(/[\/\\:*?"<>|]/g, "-")
    .replace(/\s+/g, " ");
}

function escapeDriveQueryLiteral(value) {
  // Drive query string literal uses single quotes; escape them
  return String(value).replace(/'/g, "\\'");
}



async function findFilesByExactNameInFolder(drive, folderId, filename) {
  const q = [
    `'${folderId}' in parents`,
    `name='${escapeDriveQueryLiteral(filename)}'`,
    "trashed=false",
  ].join(" and ");

  const res = await drive.files.list({
    q,
    fields: "files(id,name)",
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
    corpora: "allDrives",
    pageSize: 100,
  });

  return res.data.files || [];
}


async function deleteFilesByIds(drive, fileIds) {
  for (const id of fileIds) {
    try {
      await drive.files.delete({
        fileId: id,
        supportsAllDrives: true,
      });
    } catch (e) {
      const code = e?.code || e?.response?.status;
      // Treat "not found" / "forbidden" as non-fatal for idempotency
      if (code === 404 || code === 403) {
        console.warn("[Drive delete] skip", { id, code, msg: e?.message });
        continue;
      }
      throw e;
    }
  }
}


async function deleteExistingPdfByFilename(drive, folderId, filename) {
  const files = await findFilesByExactNameInFolder(drive, folderId, filename);
  if (!files.length) return 0;

  await deleteFilesByIds(drive, files.map(f => f.id));
  console.log("[deleteExistingPdfByFilename] matches:", files.map(f => f.id));
  return files.length;
 
}





/*  
         :::::::::::::::module.export::::::::::::::::::::
In Node.js (CommonJS), module.exports is how a file (module) exposes 
functions/constants so that another file can require() and use them.
E.g. all functions defined above are added to module.exports (below) so they can be exported to index.js

::::::::::They are referenced in index.js using the below :::::::::::::::

const invipdfs = require("./invipdfs");
await invipdfs.deleteExistingPdfByFilename(drive, ticketFolder.id, filename);

*/
//So index.js can call them.

module.exports = {
  HOST_PDFS_FOLDER_ID,
  HOST_PDFS_SAMPLE_ID,
  getDriveClient,
  ensureTicketFolder,
  uploadPdfToTicketFolder,
  shareTicketFolderWithHost,
  buildPdfFilename,
  sanitizeFilename,

  // NEW exports
  findFilesByExactNameInFolder,
  deleteFilesByIds,
  deleteExistingPdfByFilename,
  uploadOrUpdatePdfInFolder,
  uploadPdfToFolder,
};
