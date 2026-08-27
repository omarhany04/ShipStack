import type { SectionItem, SiteSection } from '@/content/types';
import { Icon } from './Icon';
import { Picture } from './Picture';
import { Reveal } from './Reveal';
import { ActionLink, SectionHeading, SectionShell } from './Section';

function gridColumns(count: number) {
  if (count % 3 === 0) return 'sm:grid-cols-2 lg:grid-cols-3';
  if (count % 4 === 0) return 'sm:grid-cols-2 lg:grid-cols-4';
  return count === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-6 lg:[&>*]:col-span-2 lg:[&>*:nth-last-child(-n+2)]:col-span-3';
}

function Cards({ section, items }: { section: SiteSection; items: SectionItem[] }) {
  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="split" />
      <div className={`mt-12 grid gap-4 sm:gap-6 ${gridColumns(items.length)}`}>
        {items.map((item, index) => (
          <Reveal key={item.title} delay={(index % 3) * 80}>
            <article className="card card-hover flex h-full flex-col p-7">
              <Icon name={item.icon} className="h-7 w-7 text-accent-ink" />
              <h3 className="heading-3 mt-8">{item.title}</h3>
              <p className="mt-3 text-soft">{item.text}</p>
            </article>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}

function Bento({ section, items }: { section: SiteSection; items: SectionItem[] }) {
  const [lead, ...rest] = items;
  const side = rest.slice(0, 2);
  const bottom = rest.slice(2);
  return (
    <SectionShell section={section}>
      <SectionHeading section={section} />
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        <Reveal className="lg:col-span-2">
          <article className="hero-photo media relative flex h-full min-h-[24rem] items-end overflow-hidden">
            <Picture image={lead.image ?? section.image} sizes="(min-width: 1024px) 66vw, 100vw" className="absolute inset-0 h-full w-full" />
            <div className="hero-scrim absolute inset-0" />
            <div className="relative max-w-lg p-7 sm:p-9">
              <h3 className="heading-3 text-3xl">{lead.title}</h3>
              <p className="mt-3 text-soft">{lead.text}</p>
            </div>
          </article>
        </Reveal>
        <div className="grid gap-4">
          {side.map((item, index) => (
            <Reveal key={item.title} delay={80}>
              <article className={`card card-hover flex h-full flex-col justify-between p-7 ${index === 0 ? 'tone-accent' : ''}`}>
                <Icon name={item.icon} className="h-7 w-7" />
                <div className="mt-10">
                  <h3 className="heading-3">{item.title}</h3>
                  <p className="mt-2 text-soft">{item.text}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
      {bottom.length > 0 ? (
        <div className={`mt-4 grid gap-4 ${bottom.length === 1 ? '' : bottom.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
          {bottom.map((item) => (
            <Reveal key={item.title}>
              <article className="card card-hover h-full p-7">
                <h3 className="heading-3">{item.title}</h3>
                <p className="mt-2 text-soft">{item.text}</p>
              </article>
            </Reveal>
          ))}
        </div>
      ) : null}
    </SectionShell>
  );
}

function Rows({ section, items }: { section: SiteSection; items: SectionItem[] }) {
  return (
    <SectionShell section={section}>
      <SectionHeading section={section} align="center" />
      <div className="mt-16 space-y-16 sm:space-y-24">
        {items.slice(0, 4).map((item, index) => (
          <Reveal key={item.title}>
            <article className="grid items-center gap-8 lg:grid-cols-2 lg:gap-20">
              <Picture
                image={item.image ?? section.image}
                sizes="(min-width: 1024px) 50vw, 100vw"
                className={`media aspect-[4/3] w-full ${index % 2 ? 'lg:order-2' : ''}`}
              />
              <div>
                <h3 className="heading-2 text-3xl sm:text-4xl">{item.title}</h3>
                <p className="lead mt-5">{item.text}</p>
                {item.points?.length ? (
                  <ul className="mt-6 space-y-3">
                    {item.points.map((point) => (
                      <li key={point} className="flex gap-3">
                        <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}

function List({ section, items }: { section: SiteSection; items: SectionItem[] }) {
  return (
    <SectionShell section={section}>
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <SectionHeading section={section} />
            <ActionLink link={section.cta} kind="text" className="mt-7" />
          </div>
        </div>
        <ul className="border-t border-line lg:col-span-8">
          {items.map((item) => (
            <li key={item.title} className="border-b border-line">
              <Reveal className="grid gap-3 py-7 sm:grid-cols-2 sm:gap-10 sm:py-9">
                <h3 className="heading-3 text-2xl">{item.title}</h3>
                <p className="text-soft">{item.text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </SectionShell>
  );
}

function Media({ section, items }: { section: SiteSection; items: SectionItem[] }) {
  return (
    <SectionShell section={section}>
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
        <Reveal kind="picture">
          <Picture image={section.image ?? items[0]?.image} sizes="(min-width: 1024px) 50vw, 100vw" className="media aspect-[4/5] h-full max-h-[48rem] w-full" />
        </Reveal>
        <div className="flex flex-col justify-center">
          <SectionHeading section={section} />
          <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {items.map((item) => (
              <div key={item.title}>
                <dt className="heading-3 flex items-center gap-3">
                  <Icon name={item.icon} className="h-5 w-5 shrink-0 text-accent-ink" />
                  {item.title}
                </dt>
                <dd className="mt-2 text-soft">{item.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </SectionShell>
  );
}

const VARIANTS = { cards: Cards, bento: Bento, rows: Rows, list: List, media: Media } as const;

export function Features({ section }: { section: SiteSection }) {
  const items = section.items ?? [];
  if (items.length === 0) {
    return null;
  }

  const Variant = VARIANTS[section.variant as keyof typeof VARIANTS] ?? Cards;
  return <Variant section={section} items={items} />;
}
