import { useEffect, useRef } from 'react';
import { CameraIcon, Skeleton } from '../../components/ui/index.ts';
import { cx } from '../../lib/cx.ts';
import { usePhotoBlob } from './api.ts';

/** Renders a private attendance photo fetched with the bearer token. */
export function AttendancePhoto({
  photoUrl,
  alt,
  className,
  fit = 'cover',
}: {
  photoUrl: string;
  alt: string;
  className?: string;
  fit?: 'cover' | 'contain';
}) {
  const photo = usePhotoBlob(photoUrl);
  const imgRef = useRef<HTMLImageElement>(null);

  // The object URL is a DOM concern: create it for the <img> and revoke it on change.
  useEffect(() => {
    if (!photo.data || !imgRef.current) return;
    const url = URL.createObjectURL(photo.data);
    imgRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [photo.data]);

  if (photo.isPending) return <Skeleton className={cx('rounded-md', className)} />;
  if (photo.isError) {
    return (
      <span
        role="img"
        aria-label={`${alt} (couldn't load)`}
        className={cx('grid place-items-center rounded-md bg-paper-2 text-muted', className)}
      >
        <CameraIcon />
      </span>
    );
  }
  return (
    <img
      ref={imgRef}
      alt={alt}
      className={cx(
        'rounded-md bg-paper-2',
        fit === 'cover' ? 'object-cover' : 'object-contain',
        className,
      )}
    />
  );
}
