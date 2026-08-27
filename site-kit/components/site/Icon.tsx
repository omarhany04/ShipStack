const PATHS: Record<string, string> = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM8.5 14 7 21l5-3 5 3-1.5-7',
  bag: 'M5 8h14l1 13H4L5 8ZM9 8V6a3 3 0 0 1 6 0v2',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  book: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2V5ZM4 19a2 2 0 0 0 2 2h14',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  camera: 'M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  chat: 'M4 5h16v11H9l-5 4V5Z',
  check: 'm5 12.5 4.5 4.5L19 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2',
  close: 'M6 6l12 12M18 6 6 18',
  code: 'm8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  cup: 'M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8ZM17 9h2a2 2 0 0 1 0 5h-2M8 2v3M12 2v3',
  facebook: 'M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V9a1 1 0 0 1 0-1Z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  heart: 'M12 20S4 15 4 9a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z',
  home: 'm4 11 8-7 8 7v9H4zM10 20v-6h4v6',
  instagram: 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17 7h.01',
  layers: 'm12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5',
  leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15ZM5 19 14 10',
  linkedin: 'M4 9h3v11H4zM5.5 5.5h.01M11 20V9h3v2c1-1.6 2.3-2.3 3.7-2.3 2.3 0 3.3 1.6 3.3 4.3v7h-3v-6.500c0-1.5-.6-2.2-1.7-2.2-1.4 0-2.3 1-2.3 2.700v6z',
  lock: 'M6 11h12v10H6zM8.5 11V7a3.5 3.5 0 0 1 7 0v4',
  mail: 'M3 6h18v13H3zM3 7l9 7 9-7',
  map: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  minus: 'M5 12h14',
  phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z',
  plus: 'M12 5v14M5 12h14',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.5 7.5 20 18M8.5 16.5 20 6',
  shield: 'M12 3 5 6v6c0 5 3 7.5 7 9 4-1.5 7-4 7-9V6l-7-3ZM9 12l2 2 4-4',
  star: 'm12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8L12 3Z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  tag: 'M3 12V4h8l10 10-8 8L3 12ZM7.5 8.5h.01',
  tiktok: 'M14 3v12a4 4 0 1 1-4-4M14 3c.3 3 2.2 5 5 5.2',
  tool: 'M15 6a4 4 0 0 0-5.5 5L3 17.5 6.5 21l6.5-6.5A4 4 0 0 0 18 9l-3 2-2-2 2-3Z',
  truck: 'M3 6h11v11H3zM14 10h4l3 3v4h-7M7.5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17.5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  whatsapp: 'm3 21 1.7-5A9 9 0 1 1 8 19.300L3 21ZM9 8.500c0 3.5 3 6.5 6.5 6.500l1-2-2.5-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2.5-2 1Z',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-7 7-7s7 3 7 7M16 3.5a4 4 0 0 1 0 7M18 14.5c2.5 1 4 3.3 4 6.5',
};

export function Icon({ name = 'star', className = 'h-6 w-6' }: { name?: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={PATHS[name] ?? PATHS.star} />
    </svg>
  );
}
