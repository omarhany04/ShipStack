export function stripCodeFences(text: string) {
  const match = text.match(/^```(?:\w+)?\s*\n?([\s\S]*?)\n?\s*```$/);
  return match ? match[1].trim() : text;
}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Finds the first balanced JSON value, ignoring brackets inside strings. */
function extractBalanced(text: string) {
  const start = text.search(/[{[]/);
  if (start < 0) {
    return null;
  }

  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (char === '\\') {
        index += 1;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
    } else if (char === '{' || char === '[') {
      depth += 1;
    } else if (char === '}' || char === ']') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }

  return null;
}

/** Parses model output, tolerating fences, surrounding prose, raw newlines, and trailing commas. */
export function parseModelJson(raw: string): { text: string; value: unknown } | null {
  const text = stripCodeFences(raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim());
  const extracted = extractBalanced(text);
  const candidates = [text, ...(extracted ? [extracted] : [])];

  for (const candidate of candidates) {
    const value = tryParse(candidate);
    if (value !== undefined && typeof value === 'object' && value !== null) {
      return { text: candidate, value };
    }
  }

  if (extracted) {
    const cleaned = extracted
      .replace(/"(?:[^"\\]|\\[\s\S])*"/g, (literal) =>
        literal.replace(/\n/g, '\\n').replace(/\r/g, '').replace(/\t/g, '\\t')
      )
      .replace(/,(\s*[}\]])/g, '$1');
    const value = tryParse(cleaned);
    if (value !== undefined) {
      return { text: cleaned, value };
    }
  }

  return null;
}
