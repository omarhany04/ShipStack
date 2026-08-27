'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { site } from '@/content/site';
import type { SiteImage } from '@/content/types';
import { Icon } from './Icon';
import { Picture } from './Picture';

/** Shows one picture of a gallery at full size, with the others a key press away. */
export function Lightbox({
  images,
  index,
  onChange,
}: {
  images: SiteImage[];
  index: number | null;
  onChange: (index: number | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { close, workspace } = site.labels;
  const isOpen = index !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (isOpen && !dialog?.open) {
      dialog?.showModal();
    } else if (!isOpen && dialog?.open) {
      dialog.close();
    }
  }, [isOpen]);

  function move(step: number) {
    if (index !== null) {
      onChange((index + step + images.length) % images.length);
    }
  }

  function handleKey(event: KeyboardEvent) {
    const forward = site.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      move(event.key === forward ? 1 : -1);
    }
  }

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={index === null ? undefined : images[index]?.alt}
      onClose={() => onChange(null)}
      onKeyDown={handleKey}
      onClick={(event) => event.target === event.currentTarget && onChange(null)}
    >
      {index !== null ? <Picture key={index} image={images[index]} priority className="lightbox-image" /> : null}
      <button type="button" onClick={() => onChange(null)} aria-label={close} className="lightbox-button end-4 top-4">
        <Icon name="close" />
      </button>
      {images.length > 1 ? (
        <>
          <button type="button" onClick={() => move(-1)} aria-label={workspace.previous} className="lightbox-button bottom-4 start-4">
            <Icon name="arrow" className="icon-back h-6 w-6" />
          </button>
          <button type="button" onClick={() => move(1)} aria-label={workspace.next} className="lightbox-button bottom-4 end-4">
            <Icon name="arrow" className="icon-directional h-6 w-6" />
          </button>
        </>
      ) : null}
    </dialog>
  );
}
