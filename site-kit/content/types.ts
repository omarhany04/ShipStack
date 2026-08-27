export type SectionTone = 'base' | 'tint' | 'inverse' | 'accent';

export type SectionType =
  | 'hero'
  | 'marquee'
  | 'features'
  | 'gallery'
  | 'catalog'
  | 'story'
  | 'stats'
  | 'quote'
  | 'testimonials'
  | 'pricing'
  | 'process'
  | 'team'
  | 'faq'
  | 'cta'
  | 'contact';

export interface SiteImage {
  src: string;
  alt: string;
}

export interface SiteLink {
  label: string;
  href: string;
}

export interface SectionItem {
  title: string;
  text?: string;
  /** Price, metric, or other short highlighted value. */
  value?: string;
  /** Category, badge, or role. */
  tag?: string;
  icon?: string;
  points?: string[];
  image?: SiteImage;
  href?: string;
  featured?: boolean;
}

export interface SiteSection {
  id: string;
  type: SectionType;
  variant: string;
  tone: SectionTone;
  eyebrow?: string;
  title?: string;
  text?: string;
  image?: SiteImage;
  images?: SiteImage[];
  items?: SectionItem[];
  cta?: SiteLink;
  secondaryCta?: SiteLink;
}

export interface SitePage {
  route: string;
  name: string;
  description: string;
  sections: SiteSection[];
}

export interface WorkspaceLabels {
  overview: string;
  records: string;
  recent: string;
  search: string;
  add: string;
  edit: string;
  save: string;
  cancel: string;
  remove: string;
  confirmRemove: string;
  empty: string;
  noResults: string;
  loadFailed: string;
  saveFailed: string;
  retry: string;
  loading: string;
  previous: string;
  next: string;
  viewSite: string;
  yes: string;
  no: string;
  choose: string;
  by: string;
}

export interface SiteLabels {
  all: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  subject: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
  menu: string;
  close: string;
  hours: string;
  address: string;
  explore: string;
  rights: string;
  skip: string;
  notFound: string;
  backHome: string;
  addToCart: string;
  cart: string;
  emptyCart: string;
  total: string;
  remove: string;
  placeOrder: string;
  orderSent: string;
  workspace: WorkspaceLabels;
}

export interface SiteContent {
  name: string;
  tagline: string;
  description: string;
  language: string;
  direction: 'ltr' | 'rtl';
  logo?: SiteImage;
  contact: {
    email?: string;
    phone?: string;
    address?: string;
    hours?: string;
    /** Phone number with country code. */
    whatsapp?: string;
    /** Full addresses of the profiles. */
    instagram?: string;
    facebook?: string;
    tiktok?: string;
    linkedin?: string;
  };
  header: 'bar' | 'centered' | 'pill' | 'split';
  footer: 'columns' | 'statement' | 'compact';
  /** Turns priced catalogue items into a cart whose orders arrive as inquiries. */
  commerce: boolean;
  navigation: SiteLink[];
  workspaceLinks: SiteLink[];
  /** Main call to action, shown in the header and footer. */
  action: SiteLink;
  labels: SiteLabels;
  pages: SitePage[];
}
