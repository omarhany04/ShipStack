import { headers } from 'next/headers';

/**
 * On Vercel every request carries a short-lived token that AI Gateway accepts instead of an API key.
 * It rotates within the hour, so it is read again for each call and never stored.
 */
export function getGatewayToken(): string {
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (apiKey) {
    return apiKey;
  }

  try {
    return headers().get('x-vercel-oidc-token') ?? '';
  } catch {
    // Outside a request, for example in a script.
    return '';
  }
}
