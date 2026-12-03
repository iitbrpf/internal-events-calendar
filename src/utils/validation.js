import { z } from 'zod';
import { combineIstDateTimeToIso } from './dateUtils';

const optionalHttpUrl = z
  .string()
  .trim()
  .refine((val) => val === '' || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val), {
    message: 'Must be a valid http:// or https:// URL',
  });

export const eventFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Event title is required')
      .max(200, 'Title must be 200 characters or fewer'),
    description: z.string().trim().max(3000, 'Description is too long').optional().default(''),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date is required'),
    start_time: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Valid start time is required')
      .default('09:00'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date is required'),
    end_time: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Valid end time is required')
      .default('17:00'),
    location: z.string().trim().max(200).optional().default(''),
    organizer: z.string().trim().max(200).optional().default(''),
    category: z.string().trim().max(100).optional().default('EVENT'),
    registration_url: optionalHttpUrl.optional().default(''),
    event_page_url: optionalHttpUrl.optional().default(''),
    banner_url: optionalHttpUrl.optional().default(''),
  })
  .refine(
    (data) => {
      const startIso = combineIstDateTimeToIso(data.start_date, data.start_time);
      const endIso = combineIstDateTimeToIso(data.end_date, data.end_time);
      return new Date(endIso).getTime() >= new Date(startIso).getTime();
    },
    {
      message: 'End date and time cannot be earlier than start date and time',
      path: ['end_date'],
    }
  );

export const ALLOWED_BANNER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_BANNER_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateBannerFile(file) {
  if (!file) return 'No file selected.';
  if (!ALLOWED_BANNER_TYPES.includes(file.type)) {
    return 'Only JPEG, PNG, and WebP images are allowed.';
  }
  if (file.size > MAX_BANNER_SIZE_BYTES) {
    return 'Banner image must be 5 MB or smaller.';
  }
  return null;
}
