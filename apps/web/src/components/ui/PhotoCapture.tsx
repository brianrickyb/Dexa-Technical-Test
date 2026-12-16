import { useEffect, useId, useRef, useState } from 'react';
import { cx } from '../../lib/cx.ts';
import { Button } from './Button.tsx';
import { AlertIcon, CameraIcon, RefreshIcon, UploadIcon } from './icons.tsx';
import { validatePhoto } from './photo.ts';

/*
 * Hallmark · component: photo-capture · genre: modern-minimal · theme: custom Dexa
 * states: choose · starting camera · live · preview · camera unavailable (file fallback) · invalid file · disabled
 *
 * Takes a still from the webcam with getUserMedia, or falls back to a file
 * picker (which on phones opens the front camera via capture="user").
 */
type Mode = 'choose' | 'starting' | 'live';

export interface PhotoCaptureProps {
  value: File | null;
  onChange: (file: File | null) => void;
  /** Validation error from the surrounding form. */
  error?: string;
  disabled?: boolean;
  label?: string;
}

const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.85;

function canUseCamera(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera access was blocked. Allow it in your browser settings, or upload a photo instead.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No camera was found on this device. Upload a photo instead.';
  }
  if (name === 'NotReadableError') {
    return 'The camera is in use by another app. Close it and try again, or upload a photo.';
  }
  return "The camera couldn't start. Upload a photo instead.";
}

/** Shows a File through an object URL that is revoked when the file changes. */
function FilePreview({ file, alt }: { file: File; alt: string }) {
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (imgRef.current) imgRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={imgRef} alt={alt} className="absolute inset-0 size-full object-cover" />;
}

export function PhotoCapture({
  value,
  onChange,
  error,
  disabled,
  label = 'Proof photo',
}: PhotoCaptureProps) {
  const id = useId();
  const [mode, setMode] = useState<Mode>('choose');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraSupported = canUseCamera();

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  // Always release the camera when the component goes away.
  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    setCameraError(null);
    setFileError(null);
    setMode('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setMode('live');
      // The <video> mounts with mode 'live'; attach on the next frame.
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch (cameraFailure) {
      stopCamera();
      setCameraError(cameraErrorMessage(cameraFailure));
      setMode('choose');
    }
  };

  const cancelCamera = () => {
    stopCamera();
    setMode('choose');
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) return;
    // Mirror back to how the user saw themselves in the live preview.
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Couldn't capture the photo. Try again.");
          return;
        }
        stopCamera();
        setMode('choose');
        onChange(new File([blob], `clock-in-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  };

  const onFilePicked = (file: File | undefined) => {
    if (!file) return;
    const problem = validatePhoto(file);
    setFileError(problem);
    if (!problem) onChange(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clear = () => {
    setFileError(null);
    onChange(null);
  };

  const message = fileError ?? error;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={`${id}-label`} className="text-[13px] font-medium text-ink">
        {label}
      </span>

      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={message ? `${id}-error` : `${id}-hint`}
        className={cx(
          'relative overflow-hidden rounded-lg border bg-paper',
          message ? 'border-danger' : 'border-rule-2',
          disabled && 'opacity-60',
        )}
      >
        <div className="relative aspect-[4/3] w-full bg-paper-2">
          {(mode === 'live' || mode === 'starting') && (
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Live camera preview"
              className="absolute inset-0 size-full -scale-x-100 object-cover"
            />
          )}
          {mode === 'starting' && (
            <p className="absolute inset-0 grid place-items-center text-sm text-muted">
              Starting camera…
            </p>
          )}
          {mode === 'choose' && value && <FilePreview file={value} alt="Your proof photo" />}
          {mode === 'choose' && !value && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
              <CameraIcon size={28} className="text-muted" />
              <p className="text-sm text-ink-2">Take a photo at your workspace.</p>
              <p id={`${id}-hint`} className="text-[13px] text-muted">
                JPEG, PNG or WebP · up to 2 MB
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-rule bg-surface p-3">
          {mode === 'live' && (
            <>
              <Button icon={<CameraIcon />} onClick={capture} disabled={disabled}>
                Capture
              </Button>
              <Button variant="ghost" onClick={cancelCamera}>
                Cancel
              </Button>
            </>
          )}
          {mode === 'starting' && (
            <Button loading loadingText="Starting camera…" disabled>
              Capture
            </Button>
          )}
          {mode === 'choose' && (
            <>
              {cameraSupported && (
                <Button
                  variant={value ? 'secondary' : 'primary'}
                  icon={value ? <RefreshIcon /> : <CameraIcon />}
                  onClick={startCamera}
                  disabled={disabled}
                >
                  {value ? 'Retake' : 'Use camera'}
                </Button>
              )}
              <Button
                variant="secondary"
                icon={<UploadIcon />}
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled}
              >
                {value ? 'Choose another' : 'Upload photo'}
              </Button>
              {value && (
                <Button variant="ghost" onClick={clear} disabled={disabled} className="ml-auto">
                  Remove
                </Button>
              )}
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="user"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => onFilePicked(event.target.files?.[0])}
          />
        </div>
      </div>

      {cameraError && (
        <p role="status" className="flex items-start gap-1.5 text-[13px] text-warning">
          <AlertIcon size={14} className="mt-0.5 shrink-0" />
          {cameraError}
        </p>
      )}
      {!cameraSupported && (
        <p className="text-[13px] text-muted">
          This browser can't open the camera here, so upload a photo instead.
        </p>
      )}
      {message && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-[13px] text-danger">
          <AlertIcon size={14} className="mt-0.5 shrink-0" />
          {message}
        </p>
      )}
    </div>
  );
}
