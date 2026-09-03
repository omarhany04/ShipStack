import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from './navigation';

export default function Link({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (!event.defaultPrevented) {
      event.preventDefault();
      navigate(href);
    }
  }

  return <a href={href} onClick={follow} {...props} />;
}
