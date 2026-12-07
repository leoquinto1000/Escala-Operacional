import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ResultadoExtracaoPdf } from '../types/frequencia';
import {
  parseEscalaFromPages,
  type PdfPageLayout,
  type PdfTextItem,
} from './pdfEscalaParserCore';

// Configura o worker empacotado pelo Vite (funciona 100% no navegador em Vercel, Netlify, AI Studio e offline)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function extrairLayoutPaginaBrowser(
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

export async function extrairEscalaPdfNoNavegador(params: {
  file: File;
  ano: number;
}): Promise<ResultadoExtracaoPdf> {
  const { file, ano } = params;
  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);

  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
  });
  const doc = await loadingTask.promise;

  try {
    const pages: PdfPageLayout[] = [];
    const maxPages = Math.min(doc.numPages, 2);
    for (let i = 1; i <= maxPages; i++) {
      const page = await doc.getPage(i);
      pages.push(await extrairLayoutPaginaBrowser(page));
    }
    return parseEscalaFromPages({
      pages,
      fileName: file.name,
      ano,
    });
  } finally {
    await loadingTask.destroy();
  }
}
