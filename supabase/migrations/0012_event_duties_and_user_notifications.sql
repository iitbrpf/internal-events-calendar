-- ============================================================================
-- Migration 0012: Event Duty Assignments & User Read Status on Notifications
-- Allows event creators to assign a specific job responsibility/duty to each
-- included person, sends a personalized duty notification, and lets the
-- recipient mark their in-app notification as read.
-- ============================================================================

ALTER TABLE public.event_notifications
  ADD COLUMN IF NOT EXISTS duty TEXT,
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_event_notifications_recipient_email
  ON public.event_notifications (lower(recipient_email));

-- Column-level grant: authenticated users can ONLY update is_read (never tamper with duty/message)
GRANT UPDATE (is_read) ON public.event_notifications TO authenticated;

-- RLS policy: an active authenticated user can mark ONLY their own notifications as read
DROP POLICY IF EXISTS event_notifications_mark_own_read ON public.event_notifications;
CREATE POLICY event_notifications_mark_own_read
  ON public.event_notifications FOR UPDATE TO authenticated
  USING (
    public.is_active_user()
    AND lower(recipient_email) = lower(
      COALESCE((SELECT p.email FROM public.profiles p WHERE p.id = auth.uid()), '')
    )
  )
  WITH CHECK (
    public.is_active_user()
    AND lower(recipient_email) = lower(
      COALESCE((SELECT p.email FROM public.profiles p WHERE p.id = auth.uid()), '')
    )
  );
