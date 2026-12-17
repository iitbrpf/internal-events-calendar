import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Send,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { eventFormSchema, validateBannerFile } from '../../utils/validation';
import {
  combineIstDateTimeToIso,
  extractIstDateAndTime,
  getTodayDateKey,
} from '../../utils/dateUtils';
import {
  createEvent,
  updateEvent,
  uploadEventBanner,
} from '../../services/eventService';
import {
  fetchJobDomainsWithMembers,
  sendDummyEventNotifications,
} from '../../services/domainService';
import EventNotifyPicker from './EventNotifyPicker';
import { useAuth } from '../../hooks/useAuth';
import { getCategoryOptions, ROLES } from '../../utils/permissions';

export default function EventForm({ event = null, onSuccess, onCancel }) {
  const { profile } = useAuth();
  const isEditing = Boolean(event?.id);
  const isSuperAdmin = profile?.role === ROLES.SUPER_ADMIN;

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [bannerError, setBannerError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [submittingMode, setSubmittingMode] = useState(null); // 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED'
  const [domains, setDomains] = useState([]);
  const [selectedDomainIds, setSelectedDomainIds] = useState([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [dutiesByEmail, setDutiesByEmail] = useState({});

  useEffect(() => {
    fetchJobDomainsWithMembers()
      .then(setDomains)
      .catch(() => {});
  }, []);

  const today = getTodayDateKey();
  const initialStart = event ? extractIstDateAndTime(event.start_date) : { date: today, time: '09:00' };
  const initialEnd = event ? extractIstDateAndTime(event.end_date) : { date: today, time: '17:00' };

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: event?.title || '',
      description: event?.description || '',
      start_date: initialStart.date,
      start_time: initialStart.time,
      end_date: initialEnd.date,
      end_time: initialEnd.time,
      location: event?.location || '',
      organizer: event?.organizer || '',
      category: event?.category || 'EVENT',
      registration_url: event?.registration_url || '',
      event_page_url: event?.event_page_url || '',
      banner_url: event?.banner_url || '',
    },
  });

  useEffect(() => {
    if (event) {
      const s = extractIstDateAndTime(event.start_date);
      const e = extractIstDateAndTime(event.end_date);
      reset({
        title: event.title || '',
        description: event.description || '',
        start_date: s.date,
        start_time: s.time,
        end_date: e.date,
        end_time: e.time,
        location: event.location || '',
        organizer: event.organizer || '',
        category: event.category || 'EVENT',
        registration_url: event.registration_url || '',
        event_page_url: event.event_page_url || '',
        banner_url: event.banner_url || '',
      });
    }
  }, [event, reset]);

  const bannerUrl = watch('banner_url');

  const handleBannerSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBannerError(null);
    const err = validateBannerFile(file);
    if (err) {
      setBannerError(err);
      return;
    }

    setUploadingBanner(true);
    setUploadProgress(25);
    try {
      const progressTimer = setInterval(() => {
        setUploadProgress((p) => (p < 85 ? p + 15 : p));
      }, 150);

      const publicUrl = await uploadEventBanner(file, profile.id);
      clearInterval(progressTimer);
      setUploadProgress(100);
      setValue('banner_url', publicUrl, { shouldValidate: true, shouldDirty: true });
    } catch (uploadErr) {
      setBannerError(uploadErr.message || 'Failed to upload banner image.');
    } finally {
      setTimeout(() => {
        setUploadingBanner(false);
        setUploadProgress(0);
      }, 300);
    }
  };

  const executeSave = async (formData, targetStatus) => {
    setSubmitError(null);
    setSubmitSuccess(null);

    if (targetStatus === 'PENDING_APPROVAL') {
      const ok = window.confirm(
        'Submit this event for approval? Marketing or a Super Admin will review it before it is published.'
      );
      if (!ok) return;
    } else if (targetStatus === 'PUBLISHED' && isSuperAdmin) {
      const ok = window.confirm(
        'Publish this event immediately to the public institutional calendar?'
      );
      if (!ok) return;
    }

    setSubmittingMode(targetStatus);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description?.trim() || null,
        start_date: combineIstDateTimeToIso(formData.start_date, formData.start_time),
        end_date: combineIstDateTimeToIso(formData.end_date, formData.end_time),
        location: formData.location?.trim() || null,
        organizer: formData.organizer?.trim() || null,
        category: formData.category?.trim() || 'EVENT',
        registration_url: formData.registration_url?.trim() || null,
        event_page_url: formData.event_page_url?.trim() || null,
        banner_url: formData.banner_url?.trim() || null,
        status: targetStatus,
      };

      let saved;
      if (isEditing) {
        saved = await updateEvent(event.id, payload);
      } else {
        payload.created_by = profile.id;
        if (targetStatus === 'PUBLISHED' && isSuperAdmin) {
          payload.published_at = new Date().toISOString();
        }
        saved = await createEvent(payload);
      }

      let notifSuffix = '';
      let notifWarning = '';
      if (selectedDomainIds.length > 0 || selectedMemberIds.length > 0) {
        try {
          const notifRes = await sendDummyEventNotifications({
            event: saved,
            domains,
            selectedDomainIds,
            selectedMemberIds,
            dutiesByEmail,
            senderId: profile.id,
          });
          if (notifRes.sent > 0) {
            notifSuffix = ` Outlook email sent to ${notifRes.sent} recipient(s).`;
          } else if (notifRes.simulated > 0) {
            notifSuffix = ` Notifications logged for ${notifRes.simulated} recipient(s).`;
          }
          if (notifRes.failed > 0) {
            notifWarning = `Event saved, but the email failed for ${notifRes.failed} of ${notifRes.count} recipient(s). A Super Admin can see the details in the notification log under Teams & Domains.`;
          }
        } catch (notifErr) {
          // The event itself is saved; only the notification failed
          notifWarning = `Event saved, but notifications were not sent: ${notifErr.message}`;
        }
      }
      setSubmitSuccess(
        `${
          isEditing
            ? `Event updated (status: ${saved.status.replace('_', ' ')}).`
            : `Event saved (status: ${saved.status.replace('_', ' ')}).`
        }${notifSuffix}`
      );
      // The form closes on success, so a warning shown inside it would be missed
      if (notifWarning) window.alert(notifWarning);
      onSuccess?.(saved);
    } catch (err) {
      setSubmitError(err.message || 'Unable to save event.');
    } finally {
      setSubmittingMode(null);
    }
  };

  return (
    <div className="institutional-card p-6 sm:p-8 max-w-4xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            {isEditing ? 'Edit Event' : 'New Event'}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-[#1b2e4b]">
            {isEditing ? `Editing: ${event.title}` : 'Create Institutional Event'}
          </h2>
          <p className="mt-1 text-xs text-[#64748b]">
            All dates and times are stored in Asia/Kolkata (IST). Multi-day events are supported.
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#e5e9f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:bg-[#f8f9fc] cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>

      {isEditing && !isSuperAdmin && ['PUBLISHED', 'APPROVED'].includes(event?.status) && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <span>
            This event is currently <strong>{event.status}</strong>. Saving significant edits will
            automatically return it to <strong>Pending Approval</strong>{' '}
            and remove it from the public calendar until it is published again.
          </span>
        </div>
      )}

      {submitError && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {submitSuccess && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>{submitSuccess}</span>
        </div>
      )}

      <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
        {/* Title & Category */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="title" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              Event Title *
            </label>
            <input
              id="title"
              type="text"
              {...register('title')}
              placeholder="e.g. International Workshop on Atomic Layer Deposition"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="category" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              Category
            </label>
            <select
              id="category"
              {...register('category')}
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            >
              {getCategoryOptions(event?.category).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            {...register('description')}
            placeholder="Brief institutional summary of the conference, workshop, or gathering..."
            className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
          )}
        </div>

        {/* Start & End Date/Time (IST) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="start_date" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              Start Date *
            </label>
            <input
              id="start_date"
              type="date"
              {...register('start_date')}
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
            />
            {errors.start_date && (
              <p className="mt-1 text-xs text-rose-600">{errors.start_date.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="start_time" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              Start Time (IST)
            </label>
            <input
              id="start_time"
              type="time"
              {...register('start_time')}
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
            />
          </div>

          <div>
            <label htmlFor="end_date" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              End Date *
            </label>
            <input
              id="end_date"
              type="date"
              {...register('end_date')}
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
            />
            {errors.end_date && (
              <p className="mt-1 text-xs text-rose-600">{errors.end_date.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="end_time" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              End Time (IST)
            </label>
            <input
              id="end_time"
              type="time"
              {...register('end_time')}
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2.5 text-sm text-[#1b2e4b]"
            />
          </div>
        </div>

        {/* Location & Organizer */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="location" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              Location / Venue
            </label>
            <input
              id="location"
              type="text"
              {...register('location')}
              placeholder="e.g. ASPIRE IITBRPF / IIT Bombay"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
            />
          </div>

          <div>
            <label htmlFor="organizer" className="block text-xs font-semibold text-[#1b2e4b] mb-1.5">
              Organizer / Department
            </label>
            <input
              id="organizer"
              type="text"
              {...register('organizer')}
              placeholder="e.g. IITB Research Park Foundation"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
            />
          </div>
        </div>

        {/* Registration & Event Page URLs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="registration_url"
              className="block text-xs font-semibold text-[#1b2e4b] mb-1.5"
            >
              Registration / RSVP URL
            </label>
            <input
              id="registration_url"
              type="url"
              {...register('registration_url')}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
            />
            {errors.registration_url && (
              <p className="mt-1 text-xs text-rose-600">{errors.registration_url.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="event_page_url"
              className="block text-xs font-semibold text-[#1b2e4b] mb-1.5"
            >
              Event Page URL (Explore Event link)
            </label>
            <input
              id="event_page_url"
              type="url"
              {...register('event_page_url')}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2.5 text-sm text-[#1b2e4b]"
            />
            {errors.event_page_url && (
              <p className="mt-1 text-xs text-rose-600">{errors.event_page_url.message}</p>
            )}
          </div>
        </div>

        {/* Banner Image Upload */}
        <div className="rounded-xl border border-[#e5e9f0] bg-[#fafbfd] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[#b85478]" />
              <div>
                <p className="text-xs font-bold text-[#1b2e4b]">Event Banner Image</p>
                <p className="text-[11px] text-[#64748b]">
                  JPEG, PNG, or WebP up to 5 MB. Stored in Supabase <code>event-banners</code>.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-xs font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-[#b85478]" />
              <span>{uploadingBanner ? 'Uploading...' : 'Upload Image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingBanner}
                onChange={handleBannerSelect}
                className="sr-only"
              />
            </label>
          </div>

          {uploadingBanner && (
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e5e9f0]">
                <div
                  className="h-full rounded-full bg-[#b85478] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {bannerError && (
            <p className="mt-2 text-xs text-rose-600">{bannerError}</p>
          )}

          {bannerUrl && (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <img
                src={bannerUrl}
                alt="Event banner preview"
                className="h-28 w-52 rounded-lg border border-[#dfe4ed] object-cover bg-white"
              />
              <button
                type="button"
                onClick={() => setValue('banner_url', '', { shouldDirty: true })}
                className="inline-flex items-center gap-1 self-start rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove Banner</span>
              </button>
            </div>
          )}
        </div>

        {/* Notify Teams / Individuals & Assign Duties */}
        <EventNotifyPicker
          domains={domains}
          selectedDomainIds={selectedDomainIds}
          selectedMemberIds={selectedMemberIds}
          dutiesByEmail={dutiesByEmail}
          onChangeDomains={setSelectedDomainIds}
          onChangeMembers={setSelectedMemberIds}
          onChangeDuties={setDutiesByEmail}
        />

        {/* Form Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#eef1f6] pt-5">
          <button
            type="button"
            disabled={Boolean(submittingMode) || uploadingBanner}
            onClick={handleSubmit((data) => executeSave(data, 'DRAFT'))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-4 py-2.5 text-xs font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{submittingMode === 'DRAFT' ? 'Saving...' : 'Save as Draft'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(submittingMode) || uploadingBanner}
            onClick={handleSubmit((data) => executeSave(data, 'PENDING_APPROVAL'))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#b85478] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#9c4263] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {submittingMode === 'PENDING_APPROVAL'
                ? 'Submitting...'
                : 'Submit for Approval'}
            </span>
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              disabled={Boolean(submittingMode) || uploadingBanner}
              onClick={handleSubmit((data) => executeSave(data, 'PUBLISHED'))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {submittingMode === 'PUBLISHED' ? 'Publishing...' : 'Save & Publish'}
              </span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
