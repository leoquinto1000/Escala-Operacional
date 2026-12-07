import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { ResultadoExtracaoPdf } from '../src/types/frequencia';
import {
  parseEscalaFromPages,
  type PdfPageLayout,
  type PdfTextItem,
} from '../src/utils/pdfEscalaParserCore';

async function extrairItensPagina(page: pdfjsLib.PDFPageProxy): Promise<PdfPageLayout> {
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

export async function extrairEscalaPdfLocal(params: {
  pdfBuffer: Buffer;
  fileName: string;
  mes: number;
  ano: number;
}): Promise<ResultadoExtracaoPdf> {
  const { pdfBuffer, fileName, ano } = params;
  const data = new Uint8Array(pdfBuffer);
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
      pages.push(await extrairItensPagina(await doc.getPage(i)));
    }
    return parseEscalaFromPages({
      pages,
      fileName,
      ano,
    });
  } finally {
    await loadingTask.destroy();
  }
}
