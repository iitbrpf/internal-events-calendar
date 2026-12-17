import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, LogOut, Pencil, Plus } from 'lucide-react';
import CalendarView from '../../components/calendar/CalendarView';
import ApprovalsModal from '../../components/events/ApprovalsModal';
import EventDetailModal from '../../components/events/EventDetailModal';
import EventModal, { getSentBackReason } from '../../components/events/EventModal';
import NotificationBell from '../../components/common/NotificationBell';
import { useChangeRequests, useStaffEvents } from '../../hooks/useEvents';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { fetchDutyDirectory } from '../../services/domainService';
import { canUserEditEvent, ROLES } from '../../utils/permissions';

/** The one page every non-admin works on. */
export default function StaffCalendarPage() {
  const navigate = useNavigate();
  const { profile, logout } = useAuth();
  const perms = usePermissions();
  const { events, loading, error, refetch } = useStaffEvents();
  const { changeRequests, refetch: refetchRequests } = useChangeRequests();
  const [editingEvent, setEditingEvent] = useState(null); // {} = new event
  const [detailEvent, setDetailEvent] = useState(null);
  const [showApprovals, setShowApprovals] = useState(false);
  const [decidingEventId, setDecidingEventId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [domains, setDomains] = useState([]);

  const canCreate = perms.canCreateEvent;
  const canPublish = perms.canPublishEvent;
  const canEdit = Boolean(perms.can_edit_events) || canPublish;
  // Publishers act on the event itself and never see an approval list
  const canReview = perms.canApproveOrReject && !canPublish;

  useEffect(() => {
    if (!canCreate && !canEdit) return;
    fetchDutyDirectory()
      .then(setDomains)
      .catch(() => {});
  }, [canCreate, canEdit]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), notice.warning ? 15000 : 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Unfinished events only concern the people working on them
  const visibleEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (['PUBLISHED', 'PENDING_APPROVAL', 'APPROVED'].includes(ev.status)) return true;
        if (ev.status === 'ARCHIVED') return false;
        return (
          ev.created_by === profile?.id ||
          (profile?.role === ROLES.MARKETING && canUserEditEvent(profile, ev))
        );
      }),
    [events, profile]
  );

  const pendingRequests = useMemo(
    () => changeRequests.filter((req) => req.status === 'PENDING'),
    [changeRequests]
  );
  const pendingEventIds = useMemo(
    () => new Set(pendingRequests.map((req) => req.event_id)),
    [pendingRequests]
  );

  const eventsToReview = useMemo(
    () =>
      events.filter(
        (ev) => ev.status === 'PENDING_APPROVAL' || (ev.status === 'APPROVED' && canPublish)
      ),
    [events, canPublish]
  );
  const reviewCount = eventsToReview.length + pendingRequests.length;

  // What a publisher opened from one event's card
  const decidingEvents = eventsToReview.filter((ev) => ev.id === decidingEventId);
  const decidingRequests = pendingRequests.filter((req) => req.event_id === decidingEventId);

  const refreshAll = () => Promise.all([refetch(), refetchRequests()]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSaved = ({ isEditing, dutyCount, warning }) => {
    const result = canPublish ? 'It is now on the calendar.' : 'It is waiting for approval.';
    const parts = [`${isEditing ? 'Event saved.' : 'Event created.'} ${result}`];
    if (dutyCount > 0) {
      parts.push(`${dutyCount} ${dutyCount === 1 ? 'person was' : 'people were'} given a duty.`);
    }
    if (warning) parts.push(warning);
    setNotice({ text: parts.join(' '), warning: Boolean(warning) });
    refreshAll();
  };

  const renderStatus = (ev) => {
    let label = null;
    if (ev.status === 'REJECTED') label = 'Needs changes';
    else if (ev.status === 'DRAFT') label = 'Draft';
    else if (ev.status !== 'PUBLISHED') label = 'Waiting for approval';
    else if (pendingEventIds.has(ev.id)) label = 'Change waiting for approval';
    if (!label) return null;
    const isWaiting = label.toLowerCase().includes('waiting');
    if (canPublish && isWaiting) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDecidingEventId(ev.id);
          }}
          className="inline-flex h-8 items-center rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
        >
          {ev.status === 'PUBLISHED' ? 'Publish change' : 'Publish'}
        </button>
      );
    }
    return (
      <span
        title={getSentBackReason(ev) || undefined}
        className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800"
      >
        {label}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb]">
      <nav className="sticky top-0 z-30 border-b border-[#e7ebf2] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
          <img
            src="https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/brand-logo/aspire-logo.png"
            alt="ASPIRE"
            className="h-8 w-auto shrink-0 object-contain sm:h-9"
          />

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden truncate text-sm font-semibold text-[#1b2e4b] md:inline">
              {profile?.full_name}
            </span>
            <NotificationBell align="right" direction="down" />
            {canReview && (
              <button
                type="button"
                onClick={() => setShowApprovals(true)}
                aria-label={`Approvals, ${reviewCount} waiting`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-2.5 text-sm font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer sm:px-3"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Approvals</span>
                {reviewCount > 0 && (
                  <span className="rounded-full bg-[#b85478] px-1.5 text-[11px] font-bold text-white">
                    {reviewCount}
                  </span>
                )}
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => setEditingEvent({})}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1b2e4b] px-3 text-sm font-bold text-white hover:bg-[#2c4368] cursor-pointer sm:px-4"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Create event</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#64748b] hover:bg-[#f3f5fa] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <h1 className="mb-5 text-2xl font-extrabold tracking-tight text-[#1b2e4b] sm:text-3xl">
          Event Calendar
        </h1>

        {notice && (
          <div
            role="status"
            className={`mb-5 flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${
              notice.warning ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        <CalendarView
          events={visibleEvents}
          loading={loading}
          error={error}
          onRetry={refreshAll}
          onOpenDetails={setDetailEvent}
          renderEventActions={(ev) => (
            <>
              {renderStatus(ev)}
              {canEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingEvent(ev);
                  }}
                  aria-label={`Edit ${ev.title}`}
                  title="Edit event"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1b2e4b] text-white hover:bg-[#2c4368] cursor-pointer"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        />
      </main>

      {editingEvent !== null && (
        <EventModal
          event={editingEvent.id ? editingEvent : null}
          canPublish={canPublish}
          hasPendingChange={pendingEventIds.has(editingEvent.id)}
          domains={domains}
          userId={profile?.id}
          onClose={() => setEditingEvent(null)}
          onSaved={handleSaved}
        />
      )}

      {showApprovals && (
        <ApprovalsModal
          events={eventsToReview}
          changeRequests={pendingRequests}
          canApprove
          onClose={() => setShowApprovals(false)}
          onUpdated={refreshAll}
        />
      )}

      {decidingEvents.length + decidingRequests.length > 0 && (
        <ApprovalsModal
          title="Publish"
          events={decidingEvents}
          changeRequests={decidingRequests}
          canPublish
          onClose={() => setDecidingEventId(null)}
          onUpdated={refreshAll}
        />
      )}

      <EventDetailModal event={detailEvent} onClose={() => setDetailEvent(null)} />
    </div>
  );
}
