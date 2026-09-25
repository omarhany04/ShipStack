import type { SectionType, SiteContent } from '@/generator/site/types';
import type { Blueprint } from '@/validators/blueprint.validator';

export interface SiteSuggestion {
  id: string;
  title: string;
  prompt: string;
  /** The client has to complete the text first, because only they know the facts. */
  needsDetails?: boolean;
}

export interface SuggestionGroup {
  title: string;
  hint: string;
  suggestions: SiteSuggestion[];
}

const RECORD_IDEAS: Record<string, Array<[model: string, title: string]>> = {
  store: [['customers', 'customers with their contact details and past orders'], ['suppliers', 'suppliers and the products they deliver']],
  restaurant: [['reservations', 'table reservations with date, time, guests, and status'], ['staff shifts', 'staff shifts with name, day, and hours']],
  service: [['appointments', 'appointments with client, service, date, and status'], ['clients', 'clients with contact details and notes']],
  portfolio: [['leads', 'leads with company, budget, and stage'], ['invoices', 'invoices with client, amount, due date, and status']],
  company: [['clients', 'clients with contact details and notes'], ['quotes', 'quotes with client, amount, and status']],
  event: [['guests', 'guests with name, ticket type, and check-in status'], ['speakers', 'speakers with topic and time']],
  publication: [['subscribers', 'subscribers with email and sign-up date'], ['authors', 'authors with a short bio']],
  app: [['trial requests', 'trial requests with company, plan, and status'], ['support tickets', 'support tickets with subject, priority, and status']],
};

/** One line per offer with its current price, ready to be corrected. */
function listPrices(content: SiteContent) {
  const lines = content.pages
    .flatMap((page) => page.sections)
    .filter((section) => section.type === 'catalog' || section.type === 'pricing')
    .flatMap((section) => (section.items ?? []).map((item) => `${item.title}: ${item.value ?? ''}`));
  return [...new Set(lines)].slice(0, 12);
}

/** Looks at what a site has and what it lacks, and proposes the changes that would help it most. */
export function getSiteSuggestions(blueprint: Blueprint): SuggestionGroup[] {
  const content = blueprint.site?.content;
  if (!content) {
    return [];
  }

  const { pages } = content;
  const has = (type: SectionType) => pages.some((page) => page.sections.some((section) => section.type === type));
  const hasPage = (pattern: RegExp) => pages.some((page) => pattern.test(`${page.route} ${page.name}`));
  const home = pages[0];
  const inner = pages.find((page) => page.route !== '/' && !/contact|visit|book/i.test(page.route)) ?? home;
  const prices = listPrices(content);
  const models = blueprint.dataModels.map((model) => (model.label ?? model.name).toLowerCase());
  const records = (RECORD_IDEAS[blueprint.siteType ?? 'company'] ?? RECORD_IDEAS.company).filter(
    ([name]) => !models.some((model) => model.includes(name.split(' ').pop()?.replace(/s$/, '') ?? name))
  );

  const facts: Array<SiteSuggestion | false> = [
    prices.length > 0 && {
      id: 'prices',
      title: 'Set your real prices',
      prompt: `Set these prices:\n${prices.join('\n')}`,
      needsDetails: true,
    },
    !has('team') && {
      id: 'team',
      title: 'Introduce your team',
      prompt: 'Add a team section with these people:\nName, role: \nName, role: ',
      needsDetails: true,
    },
    !has('testimonials') && {
      id: 'reviews',
      title: 'Add real customer reviews',
      prompt: 'Add a reviews section with these exact words from customers:\n"..." - Name\n"..." - Name',
      needsDetails: true,
    },
    !has('stats') && {
      id: 'figures',
      title: 'Show real figures',
      prompt: 'Add a section with these figures:\nYears in business: \nProjects or clients: ',
      needsDetails: true,
    },
  ];
  const sections: Array<SiteSuggestion | false> = [
    !has('faq') && {
      id: 'faq',
      title: 'Answer common questions',
      prompt: `Add a section with the questions customers usually ask to the ${home.name} page.`,
    },
    !has('gallery') && {
      id: 'gallery',
      title: 'Add a photo gallery',
      prompt: `Add a photo gallery to the ${inner.name} page.`,
    },
    !has('process') && {
      id: 'process',
      title: 'Explain how it works',
      prompt: `Add a section that explains how working with us goes, step by step, to the ${home.name} page.`,
    },
    {
      id: 'headline',
      title: 'Write a bolder headline',
      prompt: `Rewrite the headline of the ${home.name} page to be shorter and bolder.`,
    },
    {
      id: 'shorter',
      title: 'Say it in fewer words',
      prompt: 'Make the text on every page shorter and simpler, and keep all the facts.',
    },
  ];
  const additions: Array<SiteSuggestion | false> = [
    !hasPage(/about|story|من نحن|قصتنا/i) && {
      id: 'about',
      title: 'Add an about page',
      prompt: 'Add an about page: how we work and what we care about.',
    },
    !hasPage(/faq|question|أسئلة/i) && {
      id: 'faq-page',
      title: 'Add a questions page',
      prompt: 'Add a page with the questions customers ask before they decide, grouped by topic.',
    },
    !hasPage(/blog|news|journal|guide|مدونة/i) && {
      id: 'guide',
      title: 'Add a tips page',
      prompt: 'Add a page with practical tips and advice for our customers.',
    },
    ...records.map(([name, description]) => ({
      id: `records-${name}`,
      title: `Manage ${name} in the dashboard`,
      prompt: `Add ${description} to the dashboard.`,
    })),
    {
      id: 'language',
      title: content.language === 'ar' ? 'Switch the site to English' : 'Switch the site to Arabic',
      prompt: `Translate the whole site to ${content.language === 'ar' ? 'English' : 'Arabic'}.`,
    },
  ];

  const keep = (entries: Array<SiteSuggestion | false>, limit: number) =>
    entries.filter((entry): entry is SiteSuggestion => Boolean(entry)).slice(0, limit);
  return [
    { title: 'Only you know this', hint: 'Fill in the blanks and the site uses them word for word.', suggestions: keep(facts, 4) },
    { title: 'Improve the pages', hint: 'Pick as many as you like, then apply them together.', suggestions: keep(sections, 4) },
    { title: 'Pages and dashboard', hint: 'Grow the site and what you manage behind it.', suggestions: keep(additions, 5) },
  ].filter((group) => group.suggestions.length > 0);
}
