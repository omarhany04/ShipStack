'use client';

import { useState, type FormEvent } from 'react';
import { site } from '@/content/site';
import type { SiteSection } from '@/content/types';
import { Icon } from './Icon';
import { Picture } from './Picture';
import { SectionHeading, SectionShell } from './Section';
import { getWhatsAppHref } from './Social';

type Status = 'idle' | 'sending' | 'sent' | 'failed';

function ContactForm({ section }: { section: SiteSection }) {
  const { labels } = site;
  const [status, setStatus] = useState<Status>('idle');
  const subjects = (section.items ?? []).map((item) => item.title);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setStatus('sending');

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      form.reset();
      setStatus('sent');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
      <label className="field">
        <span>{labels.name}</span>
        <input name="name" autoComplete="name" required />
      </label>
      <label className="field">
        <span>{labels.phone}</span>
        <input name="phone" type="tel" autoComplete="tel" />
      </label>
      <label className="field sm:col-span-2">
        <span>{labels.email}</span>
        <input name="email" type="email" autoComplete="email" required />
      </label>
      {subjects.length > 1 ? (
        <label className="field sm:col-span-2">
          <span>{labels.subject}</span>
          <select name="subject" defaultValue={subjects[0]}>
            {subjects.map((subject) => (
              <option key={subject}>{subject}</option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="field sm:col-span-2">
        <span>{labels.message}</span>
        <textarea name="message" rows={5} required />
      </label>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={status === 'sending'} className="btn btn-primary">
          {status === 'sending' ? labels.sending : section.cta?.label || labels.send}
        </button>
        <p role="status" className="text-soft">
          {status === 'sent' ? labels.sent : status === 'failed' ? labels.failed : ''}
        </p>
      </div>
    </form>
  );
}

function Details() {
  const { contact, labels } = site;
  const rows = [
    contact.phone && { icon: 'phone', label: labels.phone, value: contact.phone, href: `tel:${contact.phone.replace(/[^+\d]/g, '')}` },
    contact.whatsapp && { icon: 'whatsapp', label: 'WhatsApp', value: contact.whatsapp, href: getWhatsAppHref() },
    contact.email && { icon: 'mail', label: labels.email, value: contact.email, href: `mailto:${contact.email}` },
    contact.address && { icon: 'map', label: labels.address, value: contact.address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}` },
    contact.hours && { icon: 'clock', label: labels.hours, value: contact.hours, href: undefined },
  ].filter((row): row is { icon: string; label: string; value: string; href: string | undefined } => Boolean(row));

  return (
    <ul className="mt-10 space-y-6">
      {rows.map((row) => (
        <li key={row.icon} className="flex gap-4">
          <Icon name={row.icon} className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink" />
          <div>
            <p className="text-sm text-soft">{row.label}</p>
            {row.href ? (
              <a href={row.href} className="font-medium underline-offset-4 hover:underline">
                <bdi>{row.value}</bdi>
              </a>
            ) : (
              <p className="font-medium">{row.value}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Contact({ section }: { section: SiteSection }) {
  if (section.variant === 'photo' && section.image) {
    return (
      <SectionShell section={section}>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="hero-photo media relative flex min-h-[26rem] items-end overflow-hidden">
            <Picture image={section.image} sizes="(min-width: 1024px) 50vw, 100vw" className="absolute inset-0 h-full w-full" />
            <div className="hero-scrim absolute inset-0" />
            <div className="relative p-7 sm:p-10">
              <Details />
            </div>
          </div>
          <div>
            <SectionHeading section={section} className="mb-10" />
            <ContactForm section={section} />
          </div>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell section={section}>
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <SectionHeading section={section} />
          <Details />
        </div>
        <div className="card p-7 sm:p-10 lg:col-span-7">
          <ContactForm section={section} />
        </div>
      </div>
    </SectionShell>
  );
}
