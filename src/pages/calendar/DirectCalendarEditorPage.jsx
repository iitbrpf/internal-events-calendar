import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import CalendarView from '../../components/calendar/CalendarView';
import EventDetailModal from '../../components/events/EventDetailModal';
import EventNotifyPicker from '../../components/forms/EventNotifyPicker';
import NotificationBell from '../../components/common/NotificationBell';
import { useChangeRequests, useStaffEvents } from '../../hooks/useEvents';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { createEvent, proposeEventChange } from '../../services/eventService';
import {
  fetchJobDomainsWithMembers,
  sendDummyEventNotifications,
} from '../../services/domainService';
import {
  combineIstDateTimeToIso,
  extractIstDateAndTime,
  formatFullDateRange,
  getTodayDateKey,
} from '../../utils/dateUtils';
import { APP_TIMEZONE } from '../../services/supabase';
import { getCategoryOptions } from '../../utils/permissions';

function formatShortTime(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

function QuickEditModal({ event, pendingForEvent = [], domains = [], userId, onClose, onSaved }) {
  const isEditing = Boolean(event?.id);
  const today = getTodayDateKey();
  const initialStart = event ? extractIstDateAndTime(event.start_date) : { date: today, time: '09:00' };
  const initialEnd = event ? extractIstDateAndTime(event.end_date) : { date: today, time: '17:00' };

  const [selectedDomainIds, setSelectedDomainIds] = useState([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [dutiesByEmail, setDutiesByEmail] = useState({});

  const [form, setForm] = useState({
    title: event?.title || '',
    description: event?.description || '',
    start_date: initialStart.date,
    start_time: initialStart.time,
    end_date: initialEnd.date,
    end_time: initialEnd.time,
    location: event?.location || '',
    organizer: event?.organizer || '',
    category: event?.category || 'EVENT',
    event_page_url: event?.event_page_url || '',
    registration_url: event?.registration_url || '',
    change_note: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError('Please enter an event title.');
      return;
    }

    const startIso = combineIstDateTimeToIso(form.start_date, form.start_time);
    const endIso = combineIstDateTimeToIso(form.end_date, form.end_time);

    if (!startIso || !endIso || new Date(endIso).getTime() < new Date(startIso).getTime()) {
      setError('End date and time cannot be before start date and time.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        start_date: startIso,
        end_date: endIso,
        location: form.location.trim() || null,
        organizer: form.organizer.trim() || null,
        category: form.category.trim() || 'EVENT',
        event_page_url: form.event_page_url.trim() || null,
        registration_url: form.registration_url.trim() || null,
      };

      let targetEvent = event;
      if (isEditing) {
        await proposeEventChange(event.id, payload, form.change_note);
      } else {
        targetEvent = await createEvent({
          ...payload,
          status: 'PENDING_APPROVAL',
          created_by: userId,
        });
      }

      let notifiedCount = 0;
      let notifWarning = '';
      if (targetEvent?.id && (selectedDomainIds.length > 0 || selectedMemberIds.length > 0)) {
        try {
          const notifRes = await sendDummyEventNotifications({
            event: { ...targetEvent, ...payload },
            domains,
            selectedDomainIds,
            selectedMemberIds,
            dutiesByEmail,
            senderId: userId,
          });
          notifiedCount = notifRes.sent + notifRes.simulated;
          if (notifRes.failed > 0) {
            notifWarning = `Notification failed for ${notifRes.failed} recipient(s).`;
          }
        } catch (notifErr) {
          // The event itself is saved; only the notification failed
          notifWarning = `Notifications were not sent: ${notifErr.message}`;
        }
      }

      await onSaved(isEditing, notifiedCount, notifWarning);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2e4b]/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Event' : 'Add Event'}
    >
      <div className="institutional-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
              {isEditing ? 'Propose Event Update' : 'New Event'}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#1b2e4b]">
              {isEditing ? 'Update Event Details' : 'Add Event to Calendar'}
            </h2>
            {isEditing && event?.status === 'PUBLISHED' && (
              <p className="mt-1 text-xs text-[#64748b]">
                The current live event stays visible on the public calendar until Marketing
                approves your update.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1.5 text-[#64748b] hover:bg-[#f3f5fa] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Conflict Notice: Show existing pending change requests on this event */}
        {isEditing && pendingForEvent.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {pendingForEvent.length} pending{' '}
                {pendingForEvent.length === 1 ? 'edit is' : 'edits are'} already waiting for
                final checks:
              </span>
            </div>
            <ul className="mt-2 space-y-1.5 pl-5 list-disc">
              {pendingForEvent.map((req) => (
                <li key={req.id}>
                  <strong>{req.requester?.full_name || 'Staff'}</strong> (
                  {formatShortTime(req.created_at)}):{' '}
                  {formatFullDateRange({
                    start_date: req.proposed_values?.start_date,
                    end_date: req.proposed_values?.end_date,
                  })}
                  {req.change_note ? ` — "${req.change_note}"` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
              Event Name *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={handleChange('title')}
              placeholder="Enter event name"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={handleChange('start_date')}
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={form.start_time}
                onChange={handleChange('start_time')}
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                End Date *
              </label>
              <input
                type="date"
                required
                value={form.end_date}
                onChange={handleChange('end_date')}
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                End Time
              </label>
              <input
                type="time"
                value={form.end_time}
                onChange={handleChange('end_time')}
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Venue / Location
              </label>
              <input
                type="text"
                value={form.location}
                onChange={handleChange('location')}
                placeholder="e.g. ASPIRE IITBRPF"
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={handleChange('category')}
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
              >
                {getCategoryOptions(event?.category).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={handleChange('description')}
              placeholder="Short description of the event"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Event Link (Optional)
              </label>
              <input
                type="url"
                value={form.event_page_url}
                onChange={handleChange('event_page_url')}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-sm text-[#1b2e4b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Registration Link (Optional)
              </label>
              <input
                type="url"
                value={form.registration_url}
                onChange={handleChange('registration_url')}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-sm text-[#1b2e4b]"
              />
            </div>
          </div>

          {isEditing && (
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Reason for Change (Optional — shown to Marketing)
              </label>
              <input
                type="text"
                value={form.change_note}
                onChange={handleChange('change_note')}
                placeholder="e.g. Confirming original Dec 1 date with speakers"
                className="w-full rounded-xl border border-[#dfe4ed] bg-[#fafbfd] px-3.5 py-2 text-sm text-[#1b2e4b]"
              />
            </div>
          )}

          <EventNotifyPicker
            domains={domains}
            selectedDomainIds={selectedDomainIds}
            selectedMemberIds={selectedMemberIds}
            dutiesByEmail={dutiesByEmail}
            onChangeDomains={setSelectedDomainIds}
            onChangeMembers={setSelectedMemberIds}
            onChangeDuties={setDutiesByEmail}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-[#eef1f6] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#dfe4ed] bg-white px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#f3f5fa] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1b2e4b] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save & Send to Marketing'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DirectCalendarEditorPage() {
  const navigate = useNavigate();
  const { profile, logout } = useAuth();
  const perms = usePermissions();
  const { events, loading, error, refetch } = useStaffEvents();
  const { changeRequests, refetch: refetchRequests } = useChangeRequests();
  const [editingEvent, setEditingEvent] = useState(null);
  const [detailEvent, setDetailEvent] = useState(null);
  const [savedNotice, setSavedNotice] = useState(null);
  const [domains, setDomains] = useState([]);

  useEffect(() => {
    fetchJobDomainsWithMembers()
      .then(setDomains)
      .catch(() => {});
  }, []);

  const pendingByEventId = useMemo(() => {
    const map = new Map();
    for (const req of changeRequests) {
      if (req.status !== 'PENDING') continue;
      const list = map.get(req.event_id) || [];
      list.push(req);
      map.set(req.event_id, list);
    }
    return map;
  }, [changeRequests]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSaved = async (wasEdit, notifiedCount = 0, notifWarning = '') => {
    await Promise.all([refetch(), refetchRequests()]);
    const notifMsg =
      notifiedCount > 0 ? ` Notification sent to ${notifiedCount} recipient(s).` : '';
    setSavedNotice(
      `${
        wasEdit
          ? 'Change request submitted! The live event stays visible while Marketing reviews your update.'
          : 'New event saved and sent to the Marketing team for approval and publishing.'
      }${notifMsg}${notifWarning ? ` ${notifWarning}` : ''}`
    );
    setTimeout(() => setSavedNotice(null), notifWarning ? 15000 : 5000);
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb] flex flex-col">
      {/* Sleek Responsive Sticky Top Bar */}
      <nav className="sticky top-0 z-30 border-b border-[#e7ebf2]/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/brand-logo/aspire-logo.png"
              alt="ASPIRE Logo"
              className="h-8 sm:h-9 w-auto shrink-0 object-contain"
            />
            <div className="h-5 w-px bg-[#e2e7f0] shrink-0" />
            <span className="truncate text-xs sm:text-sm font-bold text-[#1b2e4b]">
              Welcome, {profile?.full_name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationBell align="right" direction="down" />
            {perms.canCreateEvent && (
              <button
                type="button"
                onClick={() => setEditingEvent({})}
                className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-xl bg-[#1b2e4b] px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#2c4368] active:scale-[0.98] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span className="hidden sm:inline">Add Event</span>
                <span className="sm:hidden">Add</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        <header className="mb-8 sm:mb-10">

          <h1 className="mt-3 text-3xl sm:text-[42px] font-extrabold tracking-tight leading-[1.1] text-[#1b2e4b]">
            ASPIRE Yearly &amp; <span className="text-[#b85478]">Events & Visits Calendar.</span>
          </h1>
          <p className="mt-2.5 text-sm sm:text-[15px] text-[#5f6c80]">
            {perms.can_edit_events || perms.canCreateEvent
              ? 'Use Edit or Add Event to propose updates. Published events stay live while Marketing reviews changes.'
              : 'Browse institutional conferences, workshops, and upcoming schedules.'}
          </p>
        </header>

        {savedNotice && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Exact Same 2-Column Calendar with Direct Edit Button on Every Event */}
        <main>
          <CalendarView
            events={events}
            loading={loading}
            error={error}
            onRetry={() => {
              refetch();
              refetchRequests();
            }}
            onOpenDetails={setDetailEvent}
            renderEventActions={(ev) => {
              const pendingCount = (pendingByEventId.get(ev.id) || []).length;
              return (
                <div className="inline-flex flex-wrap items-center gap-2">
                  {pendingCount > 0 && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold text-amber-700 border border-amber-200">
                      {pendingCount} Pending {pendingCount === 1 ? 'Change' : 'Changes'}
                    </span>
                  )}
                  {ev.status === 'PENDING_APPROVAL' && pendingCount === 0 && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold text-amber-700 border border-amber-200">
                      Pending For Review
                    </span>
                  )}
                  {perms.can_edit_events && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingEvent(ev);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1b2e4b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2c4368] transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              );
            }}
          />
        </main>
      </div>

      {editingEvent !== null && (
        <QuickEditModal
          event={editingEvent.id ? editingEvent : null}
          pendingForEvent={editingEvent.id ? pendingByEventId.get(editingEvent.id) || [] : []}
          domains={domains}
          userId={profile?.id}
          onClose={() => setEditingEvent(null)}
          onSaved={handleSaved}
        />
      )}

      <EventDetailModal event={detailEvent} onClose={() => setDetailEvent(null)} />
    </div>
  );
}
