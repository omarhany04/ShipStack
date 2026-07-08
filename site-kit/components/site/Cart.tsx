'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { site } from '@/content/site';
import type { SectionItem } from '@/content/types';
import { Icon } from './Icon';

interface CartLine {
  title: string;
  value: string;
  quantity: number;
}

interface CartContextValue {
  lines: CartLine[];
  count: number;
  add: (item: SectionItem) => void;
  setQuantity: (title: string, quantity: number) => void;
  clear: () => void;
  open: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = `cart:${site.name}`;
const PRICE_PATTERN = /\d[\d,]*(?:\.\d+)?/;

function parsePrice(value: string) {
  const match = value.match(PRICE_PATTERN);
  return match ? Number(match[0].replace(/,/g, '')) : null;
}

function formatTotal(lines: CartLine[]) {
  const prices = lines.map((line) => parsePrice(line.value));
  if (lines.length === 0 || prices.some((price) => price === null)) {
    return null;
  }

  const total = lines.reduce((sum, line, index) => sum + (prices[index] ?? 0) * line.quantity, 0);
  return lines[0].value.replace(PRICE_PATTERN, total.toLocaleString('en-US', { maximumFractionDigits: 2 }));
}

function readStoredLines(): CartLine[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function useCart() {
  return useContext(CartContext);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setLines(readStoredLines());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // The cart still works for this visit when storage is unavailable.
    }
  }, [lines, loaded]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      add: (item) => {
        setLines((current) =>
          current.some((line) => line.title === item.title)
            ? current.map((line) =>
                line.title === item.title ? { ...line, quantity: line.quantity + 1 } : line
              )
            : [...current, { title: item.title, value: item.value ?? '', quantity: 1 }]
        );
        dialogRef.current?.showModal();
      },
      setQuantity: (title, quantity) =>
        setLines((current) =>
          quantity < 1
            ? current.filter((line) => line.title !== title)
            : current.map((line) => (line.title === title ? { ...line, quantity } : line))
        ),
      clear: () => setLines([]),
      open: () => dialogRef.current?.showModal(),
    }),
    [lines]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        aria-label={site.labels.cart}
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="cart-dialog tone-base"
      >
        <CartPanel onClose={() => dialogRef.current?.close()} />
      </dialog>
    </CartContext.Provider>
  );
}

function CartPanel({ onClose }: { onClose: () => void }) {
  const cart = useCart();
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const { labels } = site;
  const lines = cart?.lines ?? [];
  const total = formatTotal(lines);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const order = lines.map((line) => `${line.quantity} x ${line.title} (${line.value})`).join('\n');
    setStatus('sending');

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          subject: labels.cart,
          message: total ? `${order}\n${labels.total}: ${total}` : order,
        }),
      });
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      cart?.clear();
      setStatus('sent');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <div className="flex min-h-full flex-col p-6 sm:p-8">
      <div className="flex items-center justify-between">
        <h2 className="heading-3 text-2xl">{labels.cart}</h2>
        <button type="button" onClick={onClose} className="-me-2 inline-flex h-11 w-11 items-center justify-center">
          <span className="sr-only">{labels.close}</span>
          <Icon name="close" />
        </button>
      </div>

      {lines.length === 0 ? (
        <p className="mt-8 text-soft" role="status">
          {status === 'sent' ? labels.orderSent : labels.emptyCart}
        </p>
      ) : (
        <>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {lines.map((line) => (
              <li key={line.title} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold">{line.title}</p>
                  <p className="text-sm text-soft">{line.value}</p>
                </div>
                <div className="flex items-center">
                  <button type="button" onClick={() => cart?.setQuantity(line.title, line.quantity - 1)} className="inline-flex h-10 w-10 items-center justify-center">
                    <span className="sr-only">{labels.remove}</span>
                    <Icon name="minus" className="h-4 w-4" />
                  </button>
                  <span className="min-w-6 text-center tabular-nums">{line.quantity}</span>
                  <button type="button" onClick={() => cart?.setQuantity(line.title, line.quantity + 1)} className="inline-flex h-10 w-10 items-center justify-center">
                    <span className="sr-only">{labels.addToCart}</span>
                    <Icon name="plus" className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {total ? (
            <p className="mt-5 flex justify-between text-lg font-semibold">
              <span>{labels.total}</span>
              <span className="tabular-nums">{total}</span>
            </p>
          ) : null}
          <form onSubmit={handleSubmit} className="mt-8 grid gap-4">
            <label className="field">
              <span>{labels.name}</span>
              <input name="name" autoComplete="name" required />
            </label>
            <label className="field">
              <span>{labels.phone}</span>
              <input name="phone" type="tel" autoComplete="tel" required />
            </label>
            <label className="field">
              <span>{labels.email}</span>
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <button type="submit" disabled={status === 'sending'} className="btn btn-primary mt-2">
              {status === 'sending' ? labels.sending : labels.placeOrder}
            </button>
            {status === 'failed' ? (
              <p role="alert" className="text-soft">
                {labels.failed}
              </p>
            ) : null}
          </form>
        </>
      )}
    </div>
  );
}

export function CartButton() {
  const cart = useCart();
  if (!cart) {
    return null;
  }

  return (
    <button type="button" onClick={cart.open} className="nav-link inline-flex h-11 items-center gap-2">
      <Icon name="bag" className="h-5 w-5" />
      <span className="sr-only">{site.labels.cart}</span>
      <span className="tabular-nums">{cart.count}</span>
    </button>
  );
}

export function AddToCart({ item, className = '' }: { item: SectionItem; className?: string }) {
  const cart = useCart();
  if (!cart || !item.value) {
    return null;
  }

  return (
    <button type="button" onClick={() => cart.add(item)} className={`btn btn-outline btn-small ${className}`}>
      {site.labels.addToCart}
      <span className="sr-only">: {item.title}</span>
    </button>
  );
}
