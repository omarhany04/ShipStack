'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buildSitePreview, type SitePreview } from '@/generator/site/preview';
import type { Blueprint } from '@/validators/blueprint.validator';
import SitePreviewFrame from './SitePreviewFrame';

interface ProjectResponse {
  error?: string;
  blueprint?: Blueprint | null;
  files?: Array<{ path: string; content: string }> | null;
}

/** A saved site in the whole window, the way a visitor would see it. */
export default function SiteStandalonePreview({ projectId }: { projectId: string }) {
  const [preview, setPreview] = useState<SitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, { signal: controller.signal });
        const data = (await response.json()) as ProjectResponse;
        const site = data.blueprint && buildSitePreview(data.blueprint, data.files ?? []);
        if (!site) {
          throw new Error(data.error ?? 'This project has no preview.');
        }
        document.title = site.content.name;
        setPreview(site);
      } catch (failure) {
        if (!controller.signal.aborted) {
          setError(failure instanceof Error ? failure.message : 'The preview could not be loaded.');
        }
      }
    })();
    return () => controller.abort();
  }, [projectId]);

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="text-lg font-semibold text-slate-900 dark:text-slate-50">{error}</p>
        <Link href="/projects" className="theme-button-primary rounded-full px-5 py-3 text-sm font-semibold">
          Back to my projects
        </Link>
      </main>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-white">
      {preview ? (
        <SitePreviewFrame preview={preview} title={preview.content.name} />
      ) : (
        <p role="status" className="flex h-full items-center justify-center text-sm text-slate-500">
          Loading the site...
        </p>
      )}
    </div>
  );
}
