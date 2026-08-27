import { site } from '@/content/site';
import { Icon } from './Icon';

const PROFILES = [
  { key: 'instagram', name: 'Instagram' },
  { key: 'facebook', name: 'Facebook' },
  { key: 'tiktok', name: 'TikTok' },
  { key: 'linkedin', name: 'LinkedIn' },
] as const;

export function getWhatsAppHref() {
  const digits = site.contact.whatsapp?.replace(/\D/g, '').replace(/^00/, '');
  return digits ? `https://wa.me/${digits}` : undefined;
}

export function SocialLinks({ className = '' }: { className?: string }) {
  const profiles = PROFILES.filter(({ key }) => site.contact[key]?.startsWith('https://'));
  if (profiles.length === 0) {
    return null;
  }

  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {profiles.map(({ key, name }) => (
        <li key={key}>
          <a href={site.contact[key]} target="_blank" rel="noopener noreferrer" aria-label={name} className="social-link">
            <Icon name={key} className="h-5 w-5" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Stays in the corner of every page once the business has a WhatsApp number. */
export function WhatsAppButton() {
  const href = getWhatsAppHref();
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="whatsapp-button">
      <Icon name="whatsapp" className="h-7 w-7" />
    </a>
  ) : null;
}
