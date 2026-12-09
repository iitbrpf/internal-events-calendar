import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Briefcase, Calendar, Check, CheckCheck, MapPin } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/domainService';
import { formatFullDateRange } from '../../utils/dateUtils';
import { APP_TIMEZONE } from '../../services/supabase';

function formatNotifTime(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function NotificationBell({ align = 'right', direction = 'down' }) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!profile?.email) return;
    setLoading(true);
    try {
      const data = await fetchMyNotifications(profile.email, 25);
      setItems(data);
    } catch {
      // Ignore silently if migration not applied yet
    } finally {
      setLoading(false);
    }
  }, [profile?.email]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  if (!profile?.email) return null;

  const unreadCount = items.filter((n) => !n.is_read).length;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      loadNotifications();
    }
  };

  const handleMarkRead = async (item) => {
    if (item.is_read) return;
    setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
    try {
      await markNotificationRead(item.id);
    } catch {
      // Ignore silently
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await markAllNotificationsRead(profile.email);
    } catch {
      // Ignore silently
    }
  };

  const positionClass =
    direction === 'up'
      ? align === 'left'
        ? 'bottom-full left-0 mb-2'
        : 'bottom-full right-0 mb-2'
      : align === 'left'
        ? 'top-full left-0 mt-2'
        : 'top-full right-0 mt-2';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications and assigned duties"
        title="My Notifications & Assigned Duties"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#dfe4ed] bg-white text-[#1b2e4b] hover:border-[#b85478] hover:bg-[#fdf5f8] transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4 text-[#1b2e4b]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#b85478] px-1 text-[10px] font-extrabold text-white shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute ${positionClass} z-50 w-80 sm:w-96 max-w-[90vw] rounded-2xl border border-[#e5e9f0] bg-white shadow-xl overflow-hidden`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#eef1f6] bg-[#fafbfd] px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-[#1b2e4b]">
                My Duties &amp; Notifications
              </p>
              <p className="text-[10.5px] text-[#64748b]">
                {unreadCount > 0
                  ? `${unreadCount} unread assignment${unreadCount === 1 ? '' : 's'}`
                  : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg bg-[#fce7f0] px-2 py-1 text-[10.5px] font-bold text-[#b85478] hover:bg-[#f8d4e4] cursor-pointer"
              >
                <CheckCheck className="h-3 w-3" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-[#eef1f6]">
            {loading && items.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748b]">Loading notifications...</p>
            ) : items.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <Bell className="mx-auto h-7 w-7 text-[#c5cedb]" />
                <p className="mt-2 text-xs font-bold text-[#1b2e4b]">No notifications yet</p>
                <p className="mt-0.5 text-[11px] text-[#64748b]">
                  When someone includes you in an event or assigns you a duty, it will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleMarkRead(item)}
                  className={`px-4 py-3 transition-colors ${
                    item.is_read
                      ? 'bg-white'
                      : 'bg-[#fdf5f8]/70 hover:bg-[#fdf5f8] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-extrabold text-[#1b2e4b] leading-snug">
                      {item.event?.title || item.subject}
                    </p>
                    {!item.is_read ? (
                      <span
                        title="Unread — click to mark read"
                        className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#b85478]"
                      />
                    ) : (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500 mt-0.5" />
                    )}
                  </div>

                  {item.duty && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#ecc6d6] bg-[#fce7f0]/80 px-2.5 py-1 text-[11px] font-bold text-[#9c3d61]">
                      <Briefcase className="h-3 w-3 shrink-0 text-[#b85478]" />
                      <span>Duty: {item.duty}</span>
                    </div>
                  )}

                  {item.event?.start_date && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5f6c80]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#b85478]" />
                        <span>{formatFullDateRange(item.event)}</span>
                      </span>
                      {item.event.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#b85478]" />
                          <span className="truncate max-w-[160px]">{item.event.location}</span>
                        </span>
                      )}
                    </div>
                  )}

                  <p className="mt-1.5 text-[10px] text-[#8a94a6]">
                    {item.sender?.full_name ? `Assigned by ${item.sender.full_name} • ` : ''}
                    {formatNotifTime(item.created_at)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
