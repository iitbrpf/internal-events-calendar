import * as XLSX from 'xlsx';
import { supabase } from './supabase';
import {
  combineIstDateTimeToIso,
  extractIstDateAndTime,
  getDateKeyInTimeZone,
} from '../utils/dateUtils';

export const REQUIRED_COLUMNS = ['title', 'start_date', 'end_date'];

export const TEMPLATE_COLUMNS = [
  'external_id',
  'title',
  'description',
  'start_date',
  'start_time',
  'end_date',
  'end_time',
  'location',
  'organizer',
  'category',
  'registration_url',
  'event_page_url',
];

/**
 * Download a clean Excel import template with column headers and 1 sample row.
 */
export function downloadImportTemplate() {
  const sampleRow = {
    external_id: 'EVT-2026-001',
    title: 'Annual Innovation Symposium',
    description: 'Flagship institutional symposium bringing together researchers and industry leaders.',
    start_date: '2026-12-20',
    start_time: '09:30',
    end_date: '2026-12-21',
    end_time: '17:00',
    location: 'Main Auditorium',
    organizer: 'IITB Research Park',
    category: 'CONFERENCE',
    registration_url: 'https://example.edu/register',
    event_page_url: 'https://example.edu/symposium',
  };

  const worksheet = XLSX.utils.json_to_sheet([sampleRow], { header: TEMPLATE_COLUMNS });
  worksheet['!cols'] = TEMPLATE_COLUMNS.map((col) => ({ wch: Math.max(col.length + 6, 18) }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Events');
  XLSX.writeFile(workbook, 'institutional_events_template.xlsx');
}

const MONTH_ABBR = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

/** True only for real calendar dates ('2026-02-31' is rejected). */
function isRealDateKey(str) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) return false;
  const [y, m, d] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * Read a workbook. CSV text is decoded here and kept as raw text, because SheetJS
 * would otherwise read 05/12/2026 as 12 May (US order) and garble UTF-8 characters.
 */
function readWorkbook(buffer, fileName = '') {
  if (!/\.csv$/i.test(fileName)) {
    return XLSX.read(buffer, { type: 'array', cellDates: false });
  }
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder('windows-1252').decode(buffer); // Excel's plain "CSV" format
  }
  return XLSX.read(text, { type: 'string', raw: true });
}

function normalizeDateCell(value) {
  if (value === null || value === undefined || value === '') return '';

  // Excel serial date number
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Support DD/MM/YYYY or DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  // Support 5-Dec-2026 / 5 Dec 26
  const named = str.match(/^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d{4}|\d{2})$/i);
  const monthIndex = named ? MONTH_ABBR.indexOf(named[2].toLowerCase()) : -1;
  if (monthIndex >= 0) {
    const year = named[3].length === 2 ? `20${named[3]}` : named[3];
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${named[1].padStart(2, '0')}`;
  }

  return str;
}

function normalizeTimeCell(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;

  // Excel fractional day time (0.375 -> 09:00)
  if (typeof value === 'number' && value >= 0 && value < 1) {
    const totalMinutes = Math.round(value * 24 * 60);
    const h = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const str = String(value).trim();
  const match = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (match) {
    let h = Number(match[1]);
    if (match[3]) {
      if (h < 1 || h > 12) return str;
      h = (h % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0);
    }
    const m = Number(match[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }

  return str;
}

function isValidHttpUrl(val) {
  if (!val) return true;
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val);
}

function buildEventSignature(title, startDateKey, endDateKey) {
  return `${String(title || '').trim().toLowerCase().replace(/\s+/g, ' ')}|${startDateKey}|${endDateKey}`;
}

/**
 * Parse an uploaded .xlsx, .xls, or .csv file and validate every row,
 * detecting duplicates by both `external_id` AND `title + start_date + end_date`.
 */
export async function parseAndValidateSpreadsheet(file, existingEvents = []) {
  const buffer = await file.arrayBuffer();
  const workbook = readWorkbook(buffer, file.name);
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded workbook contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error('The uploaded file has no data rows.');
  }

  const existingExternalIds = new Set();
  const existingSignatures = new Set();
  for (const ev of existingEvents) {
    if (ev.external_id?.trim()) {
      existingExternalIds.add(ev.external_id.trim().toLowerCase());
    }
    const sKey = getDateKeyInTimeZone(ev.start_date);
    const eKey = getDateKeyInTimeZone(ev.end_date);
    if (ev.title && sKey && eKey) {
      existingSignatures.add(buildEventSignature(ev.title, sKey, eKey));
    }
  }

  // Normalize headers to lowercase snake_case for comparison
  const detectedHeaders = Object.keys(rawRows[0]).map((h) => h.trim().toLowerCase());
  const missingColumns = REQUIRED_COLUMNS.filter((col) => !detectedHeaders.includes(col));

  const seenExternalIds = new Set();
  const seenSignatures = new Set();

  const rows = rawRows.map((raw, idx) => {
    const normalized = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[k.trim().toLowerCase()] = v;
    }

    const external_id = String(normalized.external_id ?? '').trim() || null;
    const title = String(normalized.title ?? '').trim();
    const description = String(normalized.description ?? '').trim() || null;
    const start_date = normalizeDateCell(normalized.start_date);
    const start_time = normalizeTimeCell(normalized.start_time, '09:00');
    const end_date = normalizeDateCell(normalized.end_date);
    const end_time = normalizeTimeCell(normalized.end_time, '17:00');
    const location = String(normalized.location ?? '').trim() || null;
    const organizer = String(normalized.organizer ?? '').trim() || null;
    const category = String(normalized.category ?? '').trim() || 'EVENT';
    const registration_url = String(normalized.registration_url ?? '').trim() || null;
    const event_page_url = String(normalized.event_page_url ?? '').trim() || null;

    const datesValid = isRealDateKey(start_date) && isRealDateKey(end_date);

    const errors = [];
    if (!title) errors.push('Title is required');
    if (!isRealDateKey(start_date)) errors.push('Invalid start_date (use YYYY-MM-DD)');
    if (!isRealDateKey(end_date)) errors.push('Invalid end_date (use YYYY-MM-DD)');
    if (!/^\d{2}:\d{2}$/.test(start_time)) errors.push('Invalid start_time (use HH:MM)');
    if (!/^\d{2}:\d{2}$/.test(end_time)) errors.push('Invalid end_time (use HH:MM)');

    if (datesValid) {
      const startIso = combineIstDateTimeToIso(start_date, start_time);
      const endIso = combineIstDateTimeToIso(end_date, end_time);
      if (new Date(endIso).getTime() < new Date(startIso).getTime()) {
        errors.push('End date/time cannot be before start date/time');
      }
    }

    if (!isValidHttpUrl(registration_url)) errors.push('Invalid registration_url');
    if (!isValidHttpUrl(event_page_url)) errors.push('Invalid event_page_url');

    const sig = buildEventSignature(title, start_date, end_date);
    const extLower = external_id ? external_id.toLowerCase() : null;

    const isDuplicateExternalIdInDb = Boolean(extLower && existingExternalIds.has(extLower));
    const isDuplicateContentInDb = Boolean(
      title && datesValid && existingSignatures.has(sig)
    );
    const isDuplicateInFile = Boolean(
      (extLower && seenExternalIds.has(extLower)) ||
      (title && datesValid && seenSignatures.has(sig))
    );

    if (extLower) seenExternalIds.add(extLower);
    if (title && datesValid) seenSignatures.add(sig);

    const isDuplicate = isDuplicateExternalIdInDb || isDuplicateContentInDb || isDuplicateInFile;
    let duplicateReason = null;
    if (isDuplicateExternalIdInDb) duplicateReason = 'Matches existing external_id in database';
    else if (isDuplicateContentInDb) duplicateReason = 'Duplicate event (same title & dates already exists)';
    else if (isDuplicateInFile) duplicateReason = 'Duplicate row inside uploaded file';

    return {
      rowNumber: idx + 2,
      data: {
        external_id,
        title,
        description,
        start_date,
        start_time,
        end_date,
        end_time,
        location,
        organizer,
        category,
        registration_url,
        event_page_url,
      },
      errors,
      isDuplicate,
      isDuplicateInDb: isDuplicateExternalIdInDb || isDuplicateContentInDb,
      isDuplicateExternalIdInDb,
      isDuplicateInFile,
      duplicateReason,
      isValid: errors.length === 0,
    };
  });

  return { missingColumns, rows };
}

/**
 * Record a rejected Excel import in import_jobs WITHOUT inserting any events.
 */
export async function recordRejectedImport({ rows, fileName, userId }) {
  const duplicateRows = rows.filter((r) => r.isDuplicate);
  const errorSummary = duplicateRows.map((r) => ({
    row: r.rowNumber,
    title: r.data.title,
    external_id: r.data.external_id,
    reason: r.duplicateReason || 'Duplicate event',
  }));

  await supabase.from('import_jobs').insert({
    uploaded_by: userId,
    file_name: fileName,
    total_rows: rows.length,
    successful_rows: 0,
    failed_rows: rows.length,
    status: 'FAILED',
    error_summary: {
      rejected_by_admin: true,
      duplicate_count: duplicateRows.length,
      message: `Import rejected by admin: ${duplicateRows.length} duplicate event(s) found.`,
      duplicates: errorSummary,
    },
  });

  return {
    totalRows: rows.length,
    successfulRows: 0,
    skippedRows: 0,
    failedRows: rows.length,
    duplicateCount: duplicateRows.length,
    status: 'REJECTED',
    errorSummary,
  };
}

/**
 * Execute bulk import through standard Supabase RLS-enforced operations.
 * importMode:
 *  - 'fresh_only': insert ONLY fresh non-duplicate valid rows (skip all duplicates)
 *  - 'include_duplicates': update matching external_id or insert all valid rows (admin explicitly confirmed)
 */
export async function executeBulkImport({
  rows,
  importMode = 'fresh_only',
  targetStatus = 'DRAFT',
  fileName,
  userId,
}) {
  const safeStatus = targetStatus === 'PENDING_APPROVAL' ? 'PENDING_APPROVAL' : 'DRAFT';

  let successfulRows = 0;
  let skippedRows = 0;
  let failedRows = 0;
  const errorSummary = [];

  for (const row of rows) {
    if (!row.isValid) {
      failedRows += 1;
      errorSummary.push({
        row: row.rowNumber,
        external_id: row.data.external_id,
        reason: row.errors.join('; '),
      });
      continue;
    }

    if (row.isDuplicate && importMode === 'fresh_only') {
      skippedRows += 1;
      errorSummary.push({
        row: row.rowNumber,
        external_id: row.data.external_id,
        reason: `Skipped duplicate: ${row.duplicateReason}`,
      });
      continue;
    }

    const payload = {
      external_id: row.data.external_id,
      title: row.data.title,
      description: row.data.description,
      start_date: combineIstDateTimeToIso(row.data.start_date, row.data.start_time),
      end_date: combineIstDateTimeToIso(row.data.end_date, row.data.end_time),
      location: row.data.location,
      organizer: row.data.organizer,
      category: row.data.category,
      registration_url: row.data.registration_url,
      event_page_url: row.data.event_page_url,
      status: safeStatus,
    };

    try {
      if (row.isDuplicateExternalIdInDb && row.data.external_id) {
        const { data: updated, error: updateErr } = await supabase
          .from('events')
          .update(payload)
          .eq('external_id', row.data.external_id)
          .select('id');

        if (updateErr) throw new Error(updateErr.message);
        if (!updated || updated.length === 0) {
          throw new Error(
            'Permission denied or event not found for update (RLS enforces team ownership).'
          );
        }
        successfulRows += 1;
      } else {
        const { error: insertErr } = await supabase.from('events').insert({
          ...payload,
          created_by: userId,
        });
        if (insertErr) throw new Error(insertErr.message);
        successfulRows += 1;
      }
    } catch (err) {
      failedRows += 1;
      errorSummary.push({
        row: row.rowNumber,
        external_id: row.data.external_id,
        reason: err.message || 'Database rejected row',
      });
    }
  }

  const jobStatus =
    failedRows === 0
      ? 'COMPLETED'
      : successfulRows > 0
        ? 'PARTIAL'
        : 'FAILED';

  await supabase.from('import_jobs').insert({
    uploaded_by: userId,
    file_name: fileName,
    total_rows: rows.length,
    successful_rows: successfulRows,
    failed_rows: failedRows,
    status: jobStatus,
    error_summary: errorSummary.length > 0 ? errorSummary : null,
  });

  return {
    totalRows: rows.length,
    successfulRows,
    skippedRows,
    failedRows,
    status: jobStatus,
    errorSummary,
  };
}

export async function fetchImportJobs(limit = 30) {
  const { data, error } = await supabase
    .from('import_jobs')
    .select(
      `
      id, file_name, total_rows, successful_rows, failed_rows, status, error_summary, created_at,
      uploader:profiles!import_jobs_uploaded_by_fkey(id, full_name, role)
      `
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || 'Failed to load import history.');
  }

  return data ?? [];
}

/**
 * Export events to Excel (.xlsx) or CSV (.csv) formatted in Asia/Kolkata.
 */
export function exportEventsToFile(events = [], format = 'xlsx', filePrefix = 'institutional_events') {
  const rows = events.map((ev) => {
    const start = extractIstDateAndTime(ev.start_date);
    const end = extractIstDateAndTime(ev.end_date);
    return {
      external_id: ev.external_id || '',
      title: ev.title || '',
      status: ev.status || '',
      category: ev.category || '',
      start_date: start.date,
      start_time: start.time,
      end_date: end.date,
      end_time: end.time,
      location: ev.location || '',
      organizer: ev.organizer || '',
      description: ev.description || '',
      registration_url: ev.registration_url || '',
      event_page_url: ev.event_page_url || '',
      created_by: ev.creator?.full_name || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Events');

  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'csv') {
    XLSX.writeFile(workbook, `${filePrefix}_${stamp}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(workbook, `${filePrefix}_${stamp}.xlsx`, { bookType: 'xlsx' });
  }
}
