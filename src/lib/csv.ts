/** Reads comma, semicolon, or tab separated text, including quoted cells with line breaks. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = source.slice(0, source.indexOf('\n') < 0 ? undefined : source.indexOf('\n'));
  const separator = [',', ';', '\t'].reduce((best, entry) =>
    firstLine.split(entry).length > firstLine.split(best).length ? entry : best
  );
  const rows: string[][] = [[]];
  let cell = '';
  let isQuoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (isQuoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        isQuoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && !cell.trim()) {
      isQuoted = true;
      cell = '';
    } else if (character === separator || character === '\n') {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
      if (character === '\n') {
        rows.push([]);
      }
    } else {
      cell += character;
    }
  }
  rows[rows.length - 1].push(cell.trim());
  return rows.filter((row) => row.some(Boolean));
}

export function toCsv(rows: unknown[][]) {
  const cell = (value: unknown) => {
    const text = value === null || value === undefined ? '' : String(value);
    // A leading = + - @ would run as a formula in spreadsheet programs.
    const safe = typeof value === 'string' && /^[=+\-@]/.test(text) ? `'${text}` : text;
    return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // The mark makes Excel read Arabic correctly.
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`;
}
