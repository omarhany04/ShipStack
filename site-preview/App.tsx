import { Component, useEffect, type ReactNode } from 'react';
import { SitePage } from '@/components/site/SitePage';
import { Workspace } from '@/components/workspace/Workspace';
import { site } from '@/content/site';
import { models } from '@/lib/models';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const DASHBOARD_ROUTE = '/dashboard';

function Page({ route }: { route: string }) {
  if (route === DASHBOARD_ROUTE) {
    return <Workspace title={site.labels.workspace.overview} />;
  }
  const model = models.find((entry) => route === `${DASHBOARD_ROUTE}/${entry.slug}`);
  if (model) {
    return <Workspace title={model.label} collection={model.slug} />;
  }
  if (site.pages.some((page) => page.route === route)) {
    return <SitePage route={route} />;
  }
  return (
    <main className="wrap flex min-h-screen flex-col items-start justify-center gap-8 py-20">
      <h1 className="display">{site.labels.notFound}</h1>
      <Link href="/" className="btn btn-primary">
        {site.labels.backHome}
      </Link>
    </main>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    window.parent.postMessage({ type: 'site-preview:error', message: error.message }, '*');
  }

  render() {
    return this.state.error ? (
      <main className="wrap py-20">
        <p>This page could not be shown: {this.state.error.message}</p>
      </main>
    ) : (
      this.props.children
    );
  }
}

export function App() {
  const route = usePathname();

  useEffect(() => {
    window.parent.postMessage({ type: 'site-preview:route', route }, '*');
  }, [route]);

  return (
    <ErrorBoundary key={route}>
      <Page route={route} />
    </ErrorBoundary>
  );
}
