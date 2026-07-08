import Link from 'next/link';
import { Collection } from './Collection';
import { Overview } from './Overview';
import { WorkspaceNav } from './WorkspaceNav';
import { site } from '@/content/site';
import { models } from '@/lib/models';

/** Private area for managing records. Without a collection it shows the overview. */
export function Workspace({ title, collection }: { title: string; collection?: string }) {
  const model = models.find((entry) => entry.slug === collection);

  return (
    <div className="tone-base min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-e">
        <div className="px-5 pb-2 pt-5 lg:py-7">
          <Link href="/" className="brand text-xl">
            {site.name}
          </Link>
        </div>
        <WorkspaceNav />
        <Link href="/" className="mt-auto hidden px-5 py-6 text-sm text-soft hover:underline lg:block">
          {site.labels.workspace.viewSite}
        </Link>
      </aside>
      <main id="content" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <h1 className="heading-2 text-3xl sm:text-4xl">{title}</h1>
        <div className="mt-8">{model ? <Collection model={model} /> : <Overview models={models} />}</div>
      </main>
    </div>
  );
}
