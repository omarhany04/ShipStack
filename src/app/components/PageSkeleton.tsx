/** Shown at once while a page of the library loads. */
export default function PageSkeleton({ label, variant }: { label: string; variant: 'cards' | 'workspace' }) {
  return (
    <div role="status" className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="animate-pulse space-y-6">
        <div className="theme-card h-16 max-w-md rounded-[24px]" />
        <div className="theme-card h-40 rounded-[32px]" />
        {variant === 'cards' ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="theme-card h-64 rounded-[28px]" />
            ))}
          </div>
        ) : (
          <div className="theme-card h-[760px] rounded-[30px]" />
        )}
      </div>
    </div>
  );
}
