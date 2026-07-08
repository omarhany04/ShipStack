'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { workspaceNavigation } from '@/lib/models';

export function WorkspaceNav() {
  const pathname = usePathname();

  return (
    <nav className="overflow-x-auto px-3 pb-3 lg:pb-0">
      <ul className="flex gap-1 lg:flex-col">
        {workspaceNavigation.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={pathname === link.href ? 'page' : undefined}
              className="workspace-link"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
