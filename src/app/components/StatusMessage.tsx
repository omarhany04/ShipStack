interface StatusMessageProps {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}

export default function StatusMessage({ eyebrow, title, description, children }: StatusMessageProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl items-center px-4 py-16 sm:px-6">
      <div className="theme-card w-full rounded-[30px] p-8 sm:p-10">
        <p className="theme-eyebrow text-xs font-semibold uppercase tracking-[0.24em]">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-bold text-slate-950 dark:text-slate-50">{title}</h1>
        <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300">{description}</p>
        <div className="mt-6 flex flex-wrap gap-3">{children}</div>
      </div>
    </main>
  );
}
