import Link from 'next/link';
import { site } from '@/content/site';
import { ActionLink } from './Section';
import { SocialLinks } from './Social';

function ContactLines({ className = '' }: { className?: string }) {
  const { email, phone, address, hours } = site.contact;
  return (
    <address className={`space-y-2 not-italic ${className}`}>
      {address ? <p>{address}</p> : null}
      {phone ? (
        <p>
          <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="hover:underline">
            <bdi>{phone}</bdi>
          </a>
        </p>
      ) : null}
      {email ? (
        <p>
          <a href={`mailto:${email}`} className="hover:underline">
            <bdi>{email}</bdi>
          </a>
        </p>
      ) : null}
      {hours ? <p>{hours}</p> : null}
    </address>
  );
}

function Links({ className = '' }: { className?: string }) {
  return (
    <ul className={className}>
      {[...site.navigation, ...site.workspaceLinks].map((link) => (
        <li key={link.href}>
          <Link href={link.href} className="hover:underline">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Footer() {
  const legal = `© ${new Date().getFullYear()} ${site.name}. ${site.labels.rights}`;

  if (site.footer === 'compact') {
    return (
      <footer className="tone-base border-t border-line py-10">
        <div className="wrap flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="brand">{site.name}</p>
          <Links className="flex flex-wrap gap-x-7 gap-y-2" />
          <SocialLinks />
          <p className="text-sm text-soft">{legal}</p>
        </div>
      </footer>
    );
  }

  if (site.footer === 'statement') {
    return (
      <footer className="tone-inverse overflow-hidden pt-20">
        <div className="wrap">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="heading-2 max-w-xl">{site.tagline}</p>
              <ActionLink link={site.action} className="mt-8" />
              <SocialLinks className="mt-8" />
            </div>
            <ContactLines className="text-soft lg:col-span-3" />
            <Links className="space-y-2 lg:col-span-3" />
          </div>
          <p className="mt-16 border-t border-line pt-6 text-sm text-soft">{legal}</p>
          <p aria-hidden="true" className="footer-wordmark">
            {site.name}
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="tone-inverse pb-8 pt-16 sm:pt-20">
      <div className="wrap">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="brand text-2xl">{site.name}</p>
            <p className="mt-4 max-w-sm text-soft">{site.tagline}</p>
            <SocialLinks className="mt-6" />
          </div>
          <div className="lg:col-span-3">
            <h2 className="mb-4 font-semibold">{site.labels.explore}</h2>
            <Links className="space-y-2 text-soft" />
          </div>
          <div className="lg:col-span-4">
            <ActionLink link={site.action} />
            <ContactLines className="mt-6 text-soft" />
          </div>
        </div>
        <p className="mt-16 border-t border-line pt-6 text-sm text-soft">{legal}</p>
      </div>
    </footer>
  );
}
