import { Footer } from '@/components/site/Footer';
import { Header } from '@/components/site/Header';
import { ActionLink } from '@/components/site/Section';
import { site } from '@/content/site';

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="content" className="tone-base section">
        <div className="wrap flex min-h-[45vh] flex-col items-start justify-center">
          <h1 className="display display-page">{site.labels.notFound}</h1>
          <ActionLink link={{ label: site.labels.backHome, href: '/' }} className="mt-8" />
        </div>
      </main>
      <Footer />
    </>
  );
}
