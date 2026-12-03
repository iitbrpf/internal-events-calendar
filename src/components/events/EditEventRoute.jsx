import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EventForm from '../forms/EventForm';
import { useAuth } from '../../hooks/useAuth';
import { canUserEditEvent } from '../../utils/permissions';

export default function EditEventRoute({ events = [], loading = false, returnTo, onSaved }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();

  if (loading) {
    return (
      <div className="institutional-card p-8 text-center text-xs text-[#64748b]">
        Loading event...
      </div>
    );
  }

  const target = events.find((e) => e.id === id);

  if (!target) {
    return (
      <div className="institutional-card p-8 text-center max-w-lg mx-auto">
        <p className="text-sm font-bold text-[#1b2e4b]">Event not found</p>
        <button
          type="button"
          onClick={() => navigate(returnTo)}
          className="mt-4 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Back to Events
        </button>
      </div>
    );
  }

  if (!canUserEditEvent(profile, target)) {
    return (
      <div className="institutional-card p-8 text-center max-w-lg mx-auto">
        <p className="text-sm font-bold text-rose-700">Unauthorized</p>
        <p className="mt-1 text-xs text-[#64748b]">
          You do not have permission to edit this event.
        </p>
        <button
          type="button"
          onClick={() => navigate(returnTo)}
          className="mt-4 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Back to Events
        </button>
      </div>
    );
  }

  return (
    <EventForm
      event={target}
      onCancel={() => navigate(returnTo)}
      onSuccess={async () => {
        await onSaved?.();
        navigate(returnTo);
      }}
    />
  );
}
