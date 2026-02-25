'use client';

import { useState, useCallback, useRef } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

export interface RenderedPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist');
    // Use the worker copied to /public so it is served locally — no CDN needed
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }
  return pdfjsLib;
}

export function usePDF() {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const renderCache    = useRef<Map<string, RenderedPage>>(new Map());
  const thumbCache     = useRef<Map<number, string>>(new Map());
  const renderingTasks = useRef<Map<string, Promise<RenderedPage | null>>>(new Map());

  const loadPDF = useCallback(async (file: File) => {
    setIsLoading(true);
    setError(null);
    renderCache.current.clear();
    thumbCache.current.clear();
    renderingTasks.current.clear();
    try {
      const lib = await getPdfJs();
      const arrayBuffer = await file.arrayBuffer();
      const doc = await lib.getDocument({ data: arrayBuffer }).promise;
      setPdfDoc(doc);
      setTotalPages(doc.numPages);
      setIsLoading(false);
      return doc;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load PDF';
      setError(msg);
      setIsLoading(false);
      return null;
    }
  }, []);

  const renderPage = useCallback(
    async (
      doc: PDFDocumentProxy,
      pageNum: number,
      scale: number,
      rotation: number
    ): Promise<RenderedPage | null> => {
      const cacheKey = `${pageNum}-${scale.toFixed(3)}-${rotation}`;

      // Return cached result (with stored dimensions)
      const cached = renderCache.current.get(cacheKey);
      if (cached) return cached;

      // If another call is already rendering this key, wait for it
      const inFlight = renderingTasks.current.get(cacheKey);
      if (inFlight) return inFlight;

      const task = (async (): Promise<RenderedPage | null> => {
        try {
          const page = await doc.getPage(pageNum);
          // CSS-pixel dimensions (what the <img> will be sized to)
          const viewport = page.getViewport({ scale, rotation });
          const cssW = Math.floor(viewport.width);
          const cssH = Math.floor(viewport.height);

          // Render at full device resolution for crisp retina / HiDPI output
          const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
          const physicalViewport = page.getViewport({ scale: scale * dpr, rotation });
          const canvas = document.createElement('canvas');
          canvas.width  = Math.floor(physicalViewport.width);
          canvas.height = Math.floor(physicalViewport.height);

          const ctx = canvas.getContext('2d', { alpha: false })!;
          // White background (important for PDFs with transparent backgrounds)
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // pdfjs-dist v5: pass canvas element directly
          await page.render({ canvas, viewport: physicalViewport }).promise;

          // PNG = lossless, zero JPEG artifacts on text and sharp edges
          const dataUrl = canvas.toDataURL('image/png');
          const result: RenderedPage = { pageNum, dataUrl, width: cssW, height: cssH };
          renderCache.current.set(cacheKey, result);
          renderingTasks.current.delete(cacheKey);
          page.cleanup();
          return result;
        } catch (err) {
          console.error('renderPage error p' + pageNum + ':', err);
          renderingTasks.current.delete(cacheKey);
          return null;
        }
      })();

      renderingTasks.current.set(cacheKey, task);
      return task;
    },
    []
  );

  const renderThumbnail = useCallback(
    async (doc: PDFDocumentProxy, pageNum: number): Promise<string | null> => {
      if (thumbCache.current.has(pageNum)) {
        return thumbCache.current.get(pageNum)!;
      }
      try {
        const page = await doc.getPage(pageNum);
        // Scale 0.4 gives ~238px wide thumbs — sharp enough to read, fast to render
        const viewport = page.getViewport({ scale: 0.4 });
        const canvas = document.createElement('canvas');
        canvas.width  = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d', { alpha: false })!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, viewport }).promise;
        // WebP at 0.92 = excellent quality, ~40% smaller than PNG for thumbnails
        const supportsWebP = canvas.toDataURL('image/webp').startsWith('data:image/webp');
        const dataUrl = supportsWebP
          ? canvas.toDataURL('image/webp', 0.92)
          : canvas.toDataURL('image/png');
        thumbCache.current.set(pageNum, dataUrl);
        page.cleanup();
        return dataUrl;
      } catch (err) {
        console.error('renderThumbnail error:', err);
        return null;
      }
    },
    []
  );

  const getPageDimensions = useCallback(
    async (doc: PDFDocumentProxy, pageNum: number, scale: number, rotation: number) => {
      try {
        const page = await doc.getPage(pageNum);
        const viewport = page.getViewport({ scale, rotation });
        return { width: viewport.width, height: viewport.height };
      } catch {
        return { width: 595 * scale, height: 842 * scale };
      }
    },
    []
  );

  return {
    pdfDoc,
    totalPages,
    isLoading,
    error,
    loadPDF,
    renderPage,
    renderThumbnail,
    getPageDimensions,
  };
}
