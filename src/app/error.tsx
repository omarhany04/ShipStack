'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import StatusMessage from '@/app/components/StatusMessage';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <StatusMessage
      eyebrow="Something went wrong"
      title="This page could not be loaded"
      description="Your projects are safe. This is usually over in a few seconds, so try again."
    >
      <button type="button" onClick={retry} className="theme-button-primary rounded-full px-5 py-3 text-sm font-semibold">
        Try again
      </button>
      {/* A full page load, so nothing from the failed page is kept. */}
      <a href="/" className="theme-button-secondary inline-flex rounded-full px-5 py-3 text-sm font-semibold">
        Back to builder
      </a>
    </StatusMessage>
  );
}
