import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  downloadImportTemplate,
  executeBulkImport,
  fetchImportJobs,
  parseAndValidateSpreadsheet,
  recordRejectedImport,
} from '../../services/excelService';
import { useAuth } from '../../hooks/useAuth';
import { APP_TIMEZONE } from '../../services/supabase';

function formatJobTime(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function ExcelImportPanel({ existingEvents = [], onImported }) {
  const { profile } = useAuth();
  const [fileName, setFileName] = useState('');
  const [missingColumns, setMissingColumns] = useState([]);
  const [parsedRows, setParsedRows] = useState([]);
  const [parseError, setParseError] = useState(null);

  const [targetStatus, setTargetStatus] = useState('DRAFT'); // 'DRAFT' | 'PENDING_APPROVAL'
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const jobs = await fetchImportJobs(25);
      setHistory(jobs);
    } catch {
      // Non-fatal
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParseError(null);
    setResult(null);
    setMissingColumns([]);
    setParsedRows([]);
    setFileName(file.name);

    try {
      const { missingColumns: missing, rows } = await parseAndValidateSpreadsheet(
        file,
        existingEvents
      );
      setMissingColumns(missing);
      setParsedRows(rows);
    } catch (err) {
      setParseError(err.message || 'Unable to read spreadsheet.');
    }
  };

  const summary = useMemo(() => {
    const valid = parsedRows.filter((r) => r.isValid).length;
    const invalid = parsedRows.length - valid;
    const duplicates = parsedRows.filter((r) => r.isValid && r.isDuplicate).length;
    const fresh = parsedRows.filter((r) => r.isValid && !r.isDuplicate).length;
    return { total: parsedRows.length, valid, invalid, duplicates, fresh };
  }, [parsedRows]);

  const handleImport = async (mode) => {
    if (missingColumns.length > 0 || parsedRows.length === 0) return;

    if (mode === 'include_duplicates') {
      const overwrites = parsedRows.filter((r) => r.isValid && r.isDuplicateExternalIdInDb).length;
      const ok = window.confirm(
        `This file contains ${summary.duplicates} duplicate event(s).\nAre you sure you want to add/update ALL ${summary.valid} valid rows including duplicates?${
          overwrites > 0
            ? `\n\n${overwrites} existing event(s) will be overwritten and set to ${targetStatus.replace('_', ' ')}. Any that are published will leave the public calendar until published again.`
            : ''
        }`
      );
      if (!ok) return;
    } else {
      const ok = window.confirm(
        `Import ${summary.fresh} fresh event(s) from "${fileName}" as ${targetStatus.replace('_', ' ')}?${
          summary.duplicates > 0 ? `\n(${summary.duplicates} duplicate row(s) will be skipped.)` : ''
        }`
      );
      if (!ok) return;
    }

    setImporting(true);
    setResult(null);
    try {
      const res = await executeBulkImport({
        rows: parsedRows,
        importMode: mode,
        targetStatus,
        fileName,
        userId: profile.id,
      });
      setResult(res);
      setParsedRows([]);
      await Promise.all([onImported?.(), loadHistory()]);
    } catch (err) {
      setParseError(err.message || 'Bulk import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleRejectImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setResult(null);
    try {
      const res = await recordRejectedImport({
        rows: parsedRows,
        fileName,
        userId: profile.id,
      });
      setResult(res);
      setParsedRows([]);
      await loadHistory();
    } catch (err) {
      setParseError(err.message || 'Failed to log rejected import.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload & Options Card */}
      <div className="institutional-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
              Bulk Import
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#1b2e4b]">
              Import Events from Excel or CSV
            </h2>
            <p className="mt-0.5 text-xs text-[#64748b]">
              Automatically detects duplicate events (by <code>external_id</code> or matching Title
              + Dates) before importing. Imported events default to Draft or Pending Approval.
            </p>
          </div>

          <button
            type="button"
            onClick={downloadImportTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#eddbe3] bg-white px-3.5 py-2 text-xs font-semibold text-[#b85478] hover:bg-[#fdf5f8] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Excel Template</span>
          </button>
        </div>

        {/* Initial Workflow Status */}
        <div className="mt-5 max-w-sm">
          <label className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
            Initial Workflow Status
          </label>
          <select
            value={targetStatus}
            onChange={(e) => setTargetStatus(e.target.value)}
            className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs font-semibold text-[#1b2e4b]"
          >
            <option value="DRAFT">Draft (review before submitting)</option>
            <option value="PENDING_APPROVAL">Pending Approval (submit for approval)</option>
          </select>
        </div>

        {/* File Picker */}
        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#dce2ec] bg-[#fafbfd] p-7 text-center">
          <FileSpreadsheet className="h-8 w-8 text-[#b85478]" />
          <p className="mt-2 text-sm font-bold text-[#1b2e4b]">
            {fileName ? `Selected: ${fileName}` : 'Upload .xlsx, .xls, or .csv file'}
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            Mandatory columns: <code>title</code>, <code>start_date</code>, <code>end_date</code>.
            Dates in <code>YYYY-MM-DD</code> (Asia/Kolkata).
          </p>
          <label className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c4368] cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>Choose Spreadsheet</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>

        {/* Errors */}
        {parseError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {missingColumns.length > 0 && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              Missing required column(s): <strong>{missingColumns.join(', ')}</strong>. Download the
              template to check exact column names.
            </span>
          </div>
        )}

        {/* Result Banner */}
        {result && (
          <div
            className={`mt-4 rounded-xl border p-4 text-xs ${
              result.status === 'REJECTED'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {result.status === 'REJECTED' ? (
              <>
                <div className="flex items-center gap-2 font-bold">
                  <XCircle className="h-4 w-4 text-rose-600" />
                  <span>Import Rejected &amp; Logged</span>
                </div>
                <p className="mt-1">
                  <strong>0 events</strong> were added. Detected{' '}
                  <strong>{result.duplicateCount} duplicate event(s)</strong> out of{' '}
                  <strong>{result.totalRows}</strong> rows and recorded this rejection in Import
                  History.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Import Completed ({result.status})</span>
                </div>
                <p className="mt-1">
                  Total rows: <strong>{result.totalRows}</strong> • Saved:{' '}
                  <strong>{result.successfulRows}</strong> • Skipped duplicates:{' '}
                  <strong>{result.skippedRows}</strong> • Failed:{' '}
                  <strong>{result.failedRows}</strong>
                </p>
              </>
            )}
          </div>
        )}

        {/* Duplicate Warning & Explicit Admin Decision Prompt */}
        {parsedRows.length > 0 && missingColumns.length === 0 && summary.duplicates > 0 && (
          <div className="mt-6 rounded-2xl border-2 border-amber-300 bg-amber-50/80 p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <h3 className="text-sm font-extrabold text-amber-950">
                  {summary.duplicates} Duplicate {summary.duplicates === 1 ? 'Event' : 'Events'}{' '}
                  Detected in &ldquo;{fileName}&rdquo;
                </h3>
                <p className="mt-1 text-xs text-amber-900 leading-relaxed">
                  Out of <strong>{summary.total}</strong> rows,{' '}
                  <strong>{summary.duplicates}</strong> already exist in the system (or are
                  duplicated inside this file) and <strong>{summary.fresh}</strong> are fresh new
                  events. Choose how you want to proceed:
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {summary.fresh > 0 && (
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => handleImport('fresh_only')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {importing
                      ? 'Importing...'
                      : `Add Fresh Events Only (${summary.fresh})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={importing}
                onClick={handleRejectImport}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                <span>{importing ? 'Logging...' : 'Reject Import (Add Nothing & Log)'}</span>
              </button>

              <button
                type="button"
                disabled={importing || summary.valid === 0}
                onClick={() => handleImport('include_duplicates')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
              >
                <span>Add All Including Duplicates ({summary.valid})</span>
              </button>
            </div>
          </div>
        )}

        {/* Preview Table */}
        {parsedRows.length > 0 && missingColumns.length === 0 && (
          <div className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-bold text-[#1b2e4b]">Preview ({summary.total} rows)</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                  {summary.fresh} fresh
                </span>
                {summary.duplicates > 0 && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-700">
                    {summary.duplicates} duplicate
                  </span>
                )}
                {summary.invalid > 0 && (
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">
                    {summary.invalid} invalid
                  </span>
                )}
              </div>

              {summary.duplicates === 0 && (
                <button
                  type="button"
                  disabled={importing || summary.fresh === 0}
                  onClick={() => handleImport('fresh_only')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#b85478] px-4 py-2 text-xs font-bold text-white hover:bg-[#9c4263] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {importing ? 'Importing...' : `Import ${summary.fresh} Fresh Events`}
                  </span>
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-auto rounded-xl border border-[#eef1f6]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#f8f9fc] border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                  <tr>
                    <th className="py-2.5 px-3">Row</th>
                    <th className="py-2.5 px-3">External ID</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Dates</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f6]">
                  {parsedRows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={
                        !row.isValid
                          ? 'bg-rose-50/70'
                          : row.isDuplicate
                            ? 'bg-amber-50/70'
                            : 'bg-white'
                      }
                    >
                      <td className="py-2.5 px-3 font-semibold text-[#64748b]">{row.rowNumber}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {row.data.external_id || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1b2e4b]">
                        {row.data.title || '(missing)'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[#475569]">
                        {row.data.start_date} → {row.data.end_date}
                      </td>
                      <td className="py-2.5 px-3">
                        {!row.isValid ? (
                          <span className="text-rose-700 font-medium">{row.errors.join('; ')}</span>
                        ) : row.isDuplicate ? (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>{row.duplicateReason}</span>
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">Fresh Event</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Import History */}
      <div className="institutional-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <History className="h-4 w-4 text-[#b85478]" />
          <h3 className="text-base font-bold text-[#1b2e4b]">Import History &amp; Logs</h3>
        </div>

        {loadingHistory ? (
          <p className="py-6 text-center text-xs text-[#64748b]">Loading import history...</p>
        ) : history.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#64748b]">No imports recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                  <th className="py-2.5 pr-4">Date (IST)</th>
                  <th className="py-2.5 px-4">File</th>
                  <th className="py-2.5 px-4">Uploaded By</th>
                  <th className="py-2.5 px-4">Summary</th>
                  <th className="py-2.5 pl-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6]">
                {history.map((job) => {
                  const wasRejected = Boolean(job.error_summary?.rejected_by_admin);
                  return (
                    <tr key={job.id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-[#475569]">
                        {formatJobTime(job.created_at)}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-[#1b2e4b]">{job.file_name}</td>
                      <td className="py-2.5 px-4 text-[#475569]">
                        {job.uploader?.full_name || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-[#475569]">
                        {wasRejected
                          ? job.error_summary.message
                          : `${job.successful_rows}/${job.total_rows} saved (${job.failed_rows} failed)`}
                      </td>
                      <td className="py-2.5 pl-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            wasRejected
                              ? 'bg-rose-50 text-rose-700'
                              : job.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : job.status === 'PARTIAL'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {wasRejected ? 'REJECTED' : job.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
