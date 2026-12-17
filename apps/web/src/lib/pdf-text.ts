import type { TextItem } from 'pdfjs-dist/types/src/display/api';

/**
 * Pulls the text out of a PDF bill, in reading order, one line per visual
 * line. Runs entirely in the browser: the file is never uploaded.
 */
export async function extractPdfText(data: ArrayBuffer, maxPages = 6): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerSrc } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    disableFontFace: true,
    useSystemFonts: false,
    stopAtErrors: false,
    standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`,
    cMapUrl: `${import.meta.env.BASE_URL}pdfjs/cmaps/`,
    cMapPacked: true,
  });
  const doc = await task.promise;
  try {
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      pages.push(linesFromItems(content.items.filter((i): i is TextItem => 'str' in i)));
      page.cleanup();
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}

/** Groups text runs that share a baseline into lines, left to right. */
export function linesFromItems(items: Pick<TextItem, 'str' | 'transform' | 'hasEOL'>[]): string {
  const rows: Array<{ y: number; parts: Array<{ x: number; text: string }> }> = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const x = Number(item.transform[4] ?? 0);
    const y = Number(item.transform[5] ?? 0);
    let row = rows.find((r) => Math.abs(r.y - y) < 3);
    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x, text: item.str });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((row) =>
      row.parts
        .sort((a, b) => a.x - b.x)
        .map((p) => p.text.trim())
        .join(' '),
    )
    .join('\n');
}
