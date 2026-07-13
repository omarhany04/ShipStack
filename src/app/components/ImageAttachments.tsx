'use client';

import { useId, useState } from 'react';
import { MAX_IMAGES } from '@/lib/image-limits';
import { readImage, type ImageAttachment } from '@/lib/image-upload';

interface ImageAttachmentsProps {
  images: ImageAttachment[];
  onChange: (images: ImageAttachment[]) => void;
  disabled?: boolean;
  hint: string;
}

export default function ImageAttachments({ images, onChange, disabled, hint }: ImageAttachmentsProps) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const isFull = images.length >= MAX_IMAGES;
  const isLocked = disabled || isReading || isFull;

  async function addFiles(files: File[]) {
    const pictures = files.filter((file) => file.type.startsWith('image/'));
    const room = MAX_IMAGES - images.length;
    if (isLocked || pictures.length === 0) {
      return;
    }

    setIsReading(true);
    const results = await Promise.allSettled(pictures.slice(0, room).map(readImage));
    const added = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    setError(
      failed
        ? (failed.reason as Error).message
        : pictures.length > room
          ? `Only ${MAX_IMAGES} images can be attached at once.`
          : null
    );
    setIsReading(false);
    onChange([...images, ...added]);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        void addFiles([...event.dataTransfer.files]);
      }}
      className={`theme-card mt-4 rounded-[24px] border-dashed px-4 py-4 transition ${
        isDragging ? 'ring-2 ring-[color:var(--brand-accent)]' : ''
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Your images</p>
          <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{hint}</p>
        </div>
        <label
          htmlFor={inputId}
          className={`theme-button-secondary inline-flex shrink-0 items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold focus-within:ring-2 focus-within:ring-[color:var(--brand-accent)] ${
            isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
          }`}
        >
          {isReading ? 'Adding images...' : `Attach images (${images.length}/${MAX_IMAGES})`}
          <input
            id={inputId}
            type="file"
            accept="image/*"
            multiple
            disabled={isLocked}
            onChange={(event) => {
              void addFiles([...(event.target.files ?? [])]);
              event.target.value = '';
            }}
            className="sr-only"
          />
        </label>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-rose-600 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {images.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-3">
          {images.map((image) => (
            <li key={image.path} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.dataUrl} alt={image.name} className="h-20 w-20 rounded-2xl bg-slate-100 object-cover dark:bg-slate-800" />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(images.filter((entry) => entry.path !== image.path))}
                aria-label={`Remove ${image.name}`}
                className="absolute -right-2 -top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-sm text-white shadow transition hover:bg-rose-600 disabled:opacity-50"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
