import { z } from 'zod';
import { validatePhoto } from '../../components/ui/photo.ts';

export const NOTES_MAX_LENGTH = 500;

export const clockInSchema = z.object({
  photo: z
    .instanceof(File, { message: 'Add a photo of your workspace before clocking in.' })
    .nullable()
    .superRefine((file, ctx) => {
      if (!file) {
        ctx.addIssue({
          code: 'custom',
          message: 'Add a photo of your workspace before clocking in.',
        });
        return;
      }
      const problem = validatePhoto(file);
      if (problem) ctx.addIssue({ code: 'custom', message: problem });
    }),
  notes: z.string().max(NOTES_MAX_LENGTH, `Keep notes under ${NOTES_MAX_LENGTH} characters.`),
});
export type ClockInFormValues = z.infer<typeof clockInSchema>;
