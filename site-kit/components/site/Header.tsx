'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { site } from '@/content/site';
import type { SiteLink } from '@/content/types';
import { CartButton } from './Cart';
import { Icon } from './Icon';
import { ActionLink } from './Section';

const PHOTO_HEROES = ['fullbleed', 'page-banner'];

function Brand() {
  return (
    <Link href="/" className="brand shrink-0">
      {site.logo ? <img src={site.logo.src} alt={site.name} className="h-9 w-auto max-w-[11rem] object-contain" /> : site.name}
    </Link>
  );
}

function NavLinks({ links, pathname }: { links: SiteLink[]; pathname: string }) {
  return (
    <ul className="flex items-center gap-7">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} aria-current={pathname === link.href ? 'page' : undefined} className="nav-link">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Header() {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const links = site.navigation;
  const page = site.pages.find((entry) => entry.route === pathname);
  const canOverlay = site.header !== 'pill' && PHOTO_HEROES.includes(page?.sections[0]?.variant ?? '');
  const overlay = canOverlay && !scrolled && !open;

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const half = Math.ceil(links.length / 2);
  const mobileControls = (
    <div className="flex items-center gap-3 lg:hidden">
      <CartButton />
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="mobile-menu" className="-me-2 inline-flex h-11 w-11 items-center justify-center">
        <span className="sr-only">{open ? site.labels.close : site.labels.menu}</span>
        <Icon name={open ? 'close' : 'menu'} />
      </button>
    </div>
  );

  return (
    <header className={`site-header ${canOverlay ? 'site-header-fixed' : ''} ${overlay ? 'site-header-overlay' : ''} ${site.header === 'pill' ? 'site-header-pill' : ''}`}>
      <div className="site-header-inner">
        {site.header === 'centered' ? (
          <div className="flex h-full items-center justify-between gap-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
            <nav className="hidden lg:block">
              <NavLinks links={links.slice(0, half)} pathname={pathname} />
            </nav>
            <Brand />
            <nav className="hidden items-center justify-end gap-7 lg:flex">
              <NavLinks links={links.slice(half)} pathname={pathname} />
              <CartButton />
              <ActionLink link={site.action} className="btn-small" />
            </nav>
            {mobileControls}
          </div>
        ) : (
          <div className="flex h-full items-center justify-between gap-8">
            <Brand />
            <nav className={`hidden lg:block ${site.header === 'split' ? 'me-auto' : ''}`}>
              <NavLinks links={links} pathname={pathname} />
            </nav>
            <div className="hidden items-center gap-5 lg:flex">
              {site.header === 'split' && site.contact.phone ? (
                <a href={`tel:${site.contact.phone.replace(/[^+\d]/g, '')}`} className="nav-link max-xl:hidden">
                  <bdi>{site.contact.phone}</bdi>
                </a>
              ) : null}
              <CartButton />
              <ActionLink link={site.action} className="btn-small" />
            </div>
            {mobileControls}
          </div>
        )}
      </div>

      {open ? (
        <nav id="mobile-menu" className="mobile-menu lg:hidden">
          <ul className="wrap divide-y divide-line py-4">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={() => setOpen(false)} className="heading-3 block py-4 text-2xl">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="wrap pb-8 pt-2">
            <ActionLink link={site.action} className="w-full" />
          </div>
        </nav>
      ) : null}
    </header>
  );
}
