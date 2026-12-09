import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PdfPageLayout, PdfTextItem } from './pdfEscalaParserCore';
import {
  parseSipaFromPdfPages,
  parseSipaFromWorkbookBuffer,
  type ResultadoParseSipa,
} from './sipaDiariaParserCore';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function extrairLayoutPaginaSipa(
  page: pdfjsLib.PDFPageProxy
): Promise<PdfPageLayout> {
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: PdfTextItem[] = [];

  for (const raw of content.items) {
    if (!('str' in raw)) continue;
    const str = raw.str.replace(/\s+/g, ' ').trim();
    if (!str) continue;
    const x = raw.transform[4];
    const y = vp.height - raw.transform[5];
    const w = raw.width || str.length * 4;
    items.push({ x, y, w, cx: x + w / 2, str });
  }

  return { width: vp.width, height: vp.height, items };
}

export async function extrairSipaNoNavegador(file: File): Promise<ResultadoParseSipa> {
  const nomeLower = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (
    nomeLower.endsWith('.xlsx') ||
    nomeLower.endsWith('.xls') ||
    nomeLower.endsWith('.csv')
  ) {
    return parseSipaFromWorkbookBuffer(buffer, file.name);
  }

  if (nomeLower.endsWith('.pdf')) {
    const data = new Uint8Array(buffer);
    const loadingTask = pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true,
    });
    const doc = await loadingTask.promise;
    try {
      const pages: PdfPageLayout[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        pages.push(await extrairLayoutPaginaSipa(page));
      }
      return parseSipaFromPdfPages(pages, file.name);
    } finally {
      await loadingTask.destroy();
    }
  }

  throw new Error(
    `Formato não suportado para "${file.name}". Envie a planilha do SIPA (.xlsx, .xls, .csv) ou o relatório em PDF (.pdf).`
  );
}
