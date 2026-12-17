import React, { useState } from 'react';
import { AlertCircle, ChevronDown, X } from 'lucide-react';
import EventNotifyPicker from '../forms/EventNotifyPicker';
import {
  createEvent,
  proposeEventChange,
  saveAndPublishEvent,
  updateEvent,
} from '../../services/eventService';
import { sendDummyEventNotifications } from '../../services/domainService';
import {
  combineIstDateTimeToIso,
  extractIstDateAndTime,
  getTodayDateKey,
} from '../../utils/dateUtils';
import { getCategoryOptions } from '../../utils/permissions';

const FIELD_CLASS =
  'w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none';

/** Latest reason given when an event was sent back to its creator. */
export function getSentBackReason(event) {
  if (event?.status !== 'REJECTED') return null;
  const latest = (event.approvals || [])
    .filter((a) => a.action === 'REJECTED')
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  return latest?.comments || null;
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-[#1b2e4b]">{label}</span>
      {children}
    </label>
  );
}

/** Simple create / edit form used on the staff calendar. */
export default function EventModal({
  event = null,
  hasPendingChange = false,
  canPublish = false,
  domains = [],
  userId,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(event?.id);
  const today = getTodayDateKey();
  const start = event ? extractIstDateAndTime(event.start_date) : { date: today, time: '09:00' };
  const end = event ? extractIstDateAndTime(event.end_date) : { date: today, time: '17:00' };

  const [form, setForm] = useState({
    title: event?.title || '',
    description: event?.description || '',
    start_date: start.date,
    start_time: start.time,
    end_date: end.date,
    end_time: end.time,
    location: event?.location || '',
    category: event?.category || 'EVENT',
    event_page_url: event?.event_page_url || '',
    registration_url: event?.registration_url || '',
  });
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [dutiesByEmail, setDutiesByEmail] = useState({});
  const [moreOpen, setMoreOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const sentBackReason = getSentBackReason(event);
  const existingDuties = event?.notifications || [];

  const handleChange = (field) => (e) => {
    const { value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      // Moving the start past the end moves the end along with it
      if (field === 'start_date' && value > prev.end_date) next.end_date = value;
      return next;
    });
  };

  const saveEvent = async (payload) => {
    if (canPublish) {
      if (!isEditing) return saveAndPublishEvent(payload);
      // Send only what was changed, so a colleague's recent edit is not undone
      const changed = Object.fromEntries(
        Object.entries(payload).filter(([key, value]) =>
          key.endsWith('_date')
            ? new Date(value).getTime() !== new Date(event[key]).getTime()
            : (value ?? '') !== (event[key] ?? '')
        )
      );
      return saveAndPublishEvent(changed, event.id);
    }
    if (!isEditing) {
      return createEvent({ ...payload, status: 'PENDING_APPROVAL', created_by: userId });
    }
    const notLiveYet =
      ['DRAFT', 'REJECTED'].includes(event.status) ||
      (event.status !== 'PUBLISHED' && event.created_by === userId);
    if (notLiveYet) {
      // Nothing public to protect: save directly and (re)submit for approval
      await updateEvent(event.id, { ...payload, status: 'PENDING_APPROVAL' });
    } else {
      await proposeEventChange(event.id, payload);
    }
    return event;
  };

  const sendDuties = async (savedEvent, payload) => {
    if (selectedMemberIds.length === 0) return { count: 0, warning: '' };
    try {
      const res = await sendDummyEventNotifications({
        event: { ...savedEvent, ...payload },
        domains,
        selectedMemberIds,
        dutiesByEmail,
        senderId: userId,
      });
      return {
        count: res.sent + res.simulated,
        warning:
          res.failed > 0
            ? `The duty email could not be sent to ${res.failed} ${res.failed === 1 ? 'person' : 'people'}.`
            : '',
      };
    } catch (err) {
      // The event itself is saved; only the duties failed
      return { count: 0, warning: `The duties were not sent: ${err.message}` };
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError('Please enter the event name.');
      return;
    }

    const startIso = combineIstDateTimeToIso(form.start_date, form.start_time);
    const endIso = combineIstDateTimeToIso(form.end_date, form.end_time);
    if (!startIso || !endIso || new Date(endIso) < new Date(startIso)) {
      setError('The event cannot end before it starts.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      start_date: startIso,
      end_date: endIso,
      location: form.location.trim() || null,
      category: form.category.trim() || 'EVENT',
      event_page_url: form.event_page_url.trim() || null,
      registration_url: form.registration_url.trim() || null,
    };

    setSaving(true);
    try {
      const savedEvent = await saveEvent(payload);
      const duties = await sendDuties(savedEvent, payload);
      onClose();
      onSaved({ isEditing, dutyCount: duties.count, warning: duties.warning });
    } catch (err) {
      setError(err.message || 'Could not save the event.');
      setSaving(false);
    }
  };

  const title = isEditing ? 'Edit event' : 'Create event';
  let saveLabel = isEditing ? 'Save' : 'Create event';
  if (canPublish && event?.status !== 'PUBLISHED') saveLabel = 'Publish';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2e4b]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="institutional-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-5 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-[#1b2e4b]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1.5 text-[#64748b] hover:bg-[#f3f5fa] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {sentBackReason && (
          <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <strong>Please change:</strong> {sentBackReason}
          </p>
        )}
        {hasPendingChange && (
          <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            A change to this event is already waiting for approval.
          </p>
        )}

        <form
          onSubmit={handleSave}
          onInvalidCapture={(e) => {
            // A hidden field cannot show its message, so reveal it
            if (e.target.type === 'url') setMoreOpen(true);
          }}
          className="mt-5 space-y-4"
        >
          <Field label="Event name">
            <input
              type="text"
              required
              value={form.title}
              onChange={handleChange('title')}
              className={FIELD_CLASS}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date">
              <input
                type="date"
                required
                value={form.start_date}
                onChange={handleChange('start_date')}
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="Start time">
              <input
                type="time"
                required
                value={form.start_time}
                onChange={handleChange('start_time')}
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="End date">
              <input
                type="date"
                required
                value={form.end_date}
                onChange={handleChange('end_date')}
                className={FIELD_CLASS}
              />
            </Field>
            <Field label="End time">
              <input
                type="time"
                required
                value={form.end_time}
                onChange={handleChange('end_time')}
                className={FIELD_CLASS}
              />
            </Field>
          </div>

          <Field label="Venue">
            <input
              type="text"
              value={form.location}
              onChange={handleChange('location')}
              className={FIELD_CLASS}
            />
          </Field>

          <Field label="Description">
            <textarea
              rows={2}
              value={form.description}
              onChange={handleChange('description')}
              className={FIELD_CLASS}
            />
          </Field>

          {existingDuties.length > 0 && (
            <div className="text-sm text-[#475569]">
              <p className="mb-1 text-xs font-bold text-[#1b2e4b]">Duties already given</p>
              {existingDuties.map((n) => (
                <p key={n.id}>
                  <strong>{n.recipient_name}</strong>
                  {n.duty ? `: ${n.duty}` : ''}
                </p>
              ))}
            </div>
          )}

          <EventNotifyPicker
            domains={domains}
            selectedMemberIds={selectedMemberIds}
            dutiesByEmail={dutiesByEmail}
            onChangeMembers={setSelectedMemberIds}
            onChangeDuties={setDutiesByEmail}
          />

          <div>
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#b85478] hover:underline cursor-pointer"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
              />
              Category and links
            </button>
            <div className={moreOpen ? 'mt-3 space-y-4' : 'hidden'}>
              <Field label="Category">
                <select
                  value={form.category}
                  onChange={handleChange('category')}
                  className={FIELD_CLASS}
                >
                  {getCategoryOptions(event?.category).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Event link">
                <input
                  type="url"
                  value={form.event_page_url}
                  onChange={handleChange('event_page_url')}
                  placeholder="https://"
                  className={FIELD_CLASS}
                />
              </Field>
              <Field label="Registration link">
                <input
                  type="url"
                  value={form.registration_url}
                  onChange={handleChange('registration_url')}
                  placeholder="https://"
                  className={FIELD_CLASS}
                />
              </Field>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#f3f5fa] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#1b2e4b] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : saveLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
