/** Starts a phrase with a capital, for models that write everything in lower case. "iPhone repair" stays as it is. */
export function capitalize(text: string) {
  return /^[a-z][a-z'’-]*(,?\s|$)/.test(text) ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}
