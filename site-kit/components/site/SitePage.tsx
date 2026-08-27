import { Fragment, type ComponentType } from 'react';
import { site } from '@/content/site';
import type { SectionType, SiteSection } from '@/content/types';
import { CartProvider } from './Cart';
import { Catalog } from './Catalog';
import { Contact } from './Contact';
import { Cta } from './Cta';
import { Faq } from './Faq';
import { Features } from './Features';
import { Footer } from './Footer';
import { Gallery } from './Gallery';
import { Header } from './Header';
import { Hero } from './Hero';
import { Marquee } from './Marquee';
import { Pricing } from './Pricing';
import { Process } from './Process';
import { Quote } from './Quote';
import { WhatsAppButton } from './Social';
import { Stats } from './Stats';
import { Story } from './Story';
import { Team } from './Team';
import { Testimonials } from './Testimonials';

const SECTIONS: Record<SectionType, ComponentType<{ section: SiteSection }>> = {
  hero: Hero,
  marquee: Marquee,
  features: Features,
  gallery: Gallery,
  catalog: Catalog,
  story: Story,
  stats: Stats,
  quote: Quote,
  testimonials: Testimonials,
  pricing: Pricing,
  process: Process,
  team: Team,
  faq: Faq,
  cta: Cta,
  contact: Contact,
};

export function SitePage({ route }: { route: string }) {
  const page = site.pages.find((entry) => entry.route === route);
  const Provider = site.commerce ? CartProvider : Fragment;

  return (
    <Provider>
      <a href="#content" className="skip-link">
        {site.labels.skip}
      </a>
      <Header />
      <main id="content">
        {page?.sections.map((section) => {
          const Section = SECTIONS[section.type];
          return <Section key={section.id} section={section} />;
        })}
      </main>
      <Footer />
      <WhatsAppButton />
    </Provider>
  );
}
