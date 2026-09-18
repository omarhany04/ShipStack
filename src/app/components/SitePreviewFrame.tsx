'use client';

import { useEffect, useRef } from 'react';
import type { SitePreview } from '@/generator/site/preview';

interface SitePreviewFrameProps {
  preview: SitePreview;
  title: string;
  /** Page to open. Changing it moves the frame to that page. */
  route?: string;
  onRouteChange?: (route: string) => void;
  onError?: (message: string) => void;
}

interface FrameMessage {
  type?: string;
  route?: string;
  message?: string;
}

/** Shows a designed site at once. The frame has no origin of its own, so it cannot reach this page. */
export default function SitePreviewFrame({ preview, title, route, onRouteChange, onError }: SitePreviewFrameProps) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const latest = useRef({ preview, route, onRouteChange, onError });
  latest.current = { preview, route, onRouteChange, onError };

  function send(message: object) {
    frameRef.current?.contentWindow?.postMessage(message, '*');
  }

  useEffect(() => {
    function receive(event: MessageEvent<FrameMessage | null>) {
      if (event.source !== frameRef.current?.contentWindow) {
        return;
      }
      const { type, route: nextRoute, message } = event.data ?? {};
      if (type === 'site-preview:ready') {
        send({ type: 'site-preview:show', preview: latest.current.preview, route: latest.current.route });
      } else if (type === 'site-preview:route' && nextRoute) {
        latest.current.onRouteChange?.(nextRoute);
      } else if (type === 'site-preview:error' && message) {
        latest.current.onError?.(message);
      }
    }

    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  useEffect(() => {
    send({ type: 'site-preview:show', preview });
  }, [preview]);

  useEffect(() => {
    if (route) {
      send({ type: 'site-preview:navigate', route });
    }
  }, [route]);

  return (
    <iframe
      ref={frameRef}
      src="/site-preview/index.html"
      title={title}
      className="h-full w-full border-0 bg-white"
      sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox"
    />
  );
}
