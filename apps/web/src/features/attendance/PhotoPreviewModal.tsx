import { Modal } from '../../components/ui/index.ts';
import type { AttendanceRecord } from '../../lib/types.ts';
import { formatIsoDate, formatJakartaTime } from '../../lib/time.ts';
import { AttendancePhoto } from './AttendancePhoto.tsx';

/** Full-size view of a clock-in photo with its date, time and notes. */
export function PhotoPreviewModal({
  record,
  onClose,
}: {
  record: AttendanceRecord | null;
  onClose: () => void;
}) {
  const who = record?.employee?.fullName;
  return (
    <Modal
      open={Boolean(record)}
      onClose={onClose}
      size="lg"
      title={who ? `${who} · proof photo` : 'Proof photo'}
      description={
        record &&
        `${formatIsoDate(record.attendanceDate, 'long')} · clocked in at ${formatJakartaTime(record.clockInAt)} WIB`
      }
    >
      {record && (
        <figure>
          <AttendancePhoto
            photoUrl={record.photoUrl}
            alt={`Proof photo from ${formatIsoDate(record.attendanceDate)}`}
            fit="contain"
            className="aspect-[4/3] w-full border border-rule"
          />
          {record.notes && (
            <figcaption className="mt-3 text-sm leading-relaxed text-ink-2">
              <span className="label-mono mr-2 text-muted">Notes</span>
              {record.notes}
            </figcaption>
          )}
        </figure>
      )}
    </Modal>
  );
}
