import Link from 'next/link';
import StatusMessage from '@/app/components/StatusMessage';

export default function NotFound() {
  return (
    <StatusMessage
      eyebrow="Page not found"
      title="There is nothing at this address"
      description="The link may be old, or the project may have been deleted."
    >
      <Link href="/" className="theme-button-primary inline-flex rounded-full px-5 py-3 text-sm font-semibold">
        Back to builder
      </Link>
      <Link href="/projects" className="theme-button-secondary inline-flex rounded-full px-5 py-3 text-sm font-semibold">
        My projects
      </Link>
    </StatusMessage>
  );
}
