'use client';

import { useEffect, useRef, useState, memo } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { RenderedPage } from '../hooks/usePDF';

interface PDFPageProps {
  doc: PDFDocumentProxy;
  pageNum: number;
  scale: number;
  rotation: number;
  isDark: boolean;
  onVisible: (pageNum: number) => void;
  renderPage: (
    doc: PDFDocumentProxy,
    pageNum: number,
    scale: number,
    rotation: number
  ) => Promise<RenderedPage | null>;
  renderPriority: 'high' | 'normal' | 'low';
}

const PDFPage = memo(function PDFPage({
  doc,
  pageNum,
  scale,
  rotation,
  isDark,
  onVisible,
  renderPage,
  renderPriority,
}: PDFPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState<RenderedPage | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  // Refs so we can gate rendering without causing extra re-renders
  const renderedKeyRef = useRef('');   // last key that was fully rendered
  const isVisibleRef   = useRef(renderPriority === 'high' || renderPriority === 'normal');
  const [isVisible, setIsVisible] = useState(isVisibleRef.current);

  // ── Visibility observer ────────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (isVisibleRef.current) return; // already visible, skip observer
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          isVisibleRef.current = true;
          setIsVisible(true);
          onVisible(pageNum);
          obs.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: '400px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [pageNum, onVisible]);

  // Notify parent when already-visible pages are scrolled into view
  useEffect(() => {
    if (!isVisible) return;
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onVisible(pageNum);
      },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isVisible, pageNum, onVisible]);

  // ── Render effect ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!isVisible) return;

    const key = `${pageNum}-${scale.toFixed(3)}-${rotation}`;
    if (renderedKeyRef.current === key) return; // already done

    let cancelled = false;
    setIsRendering(true);

    renderPage(doc, pageNum, scale, rotation).then((result) => {
      if (cancelled) return;
      if (result) {
        renderedKeyRef.current = key;
        setRendered(result);
      }
      setIsRendering(false);
    }).catch(() => {
      if (!cancelled) setIsRendering(false);
    });

    return () => { cancelled = true; };
  }, [doc, pageNum, scale, rotation, renderPage, isVisible]);

  const w = rendered?.width  ?? Math.floor(595 * scale);
  const h = rendered?.height ?? Math.floor(842 * scale);

  return (
    <div
      ref={containerRef}
      className="pdf-page-wrapper"
      data-page={pageNum}
      style={{
        width: w,
        height: h,
        position: 'relative',
        margin: '0 auto',
        borderRadius: 4,
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: isDark
          ? '0 4px 24px rgba(0,0,0,0.55)'
          : '0 2px 16px rgba(0,0,0,0.15)',
        background: isDark ? '#1e1e1e' : '#ffffff',
      }}
    >
      {/* Shimmer skeleton shown until first render completes */}
      {(!rendered || isRendering) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: isDark
              ? 'linear-gradient(90deg,#2a2a2a 25%,#363636 50%,#2a2a2a 75%)'
              : 'linear-gradient(90deg,#f0f0f0 25%,#e4e4e4 50%,#f0f0f0 75%)',
            backgroundSize: '200% 100%',
            animation: 'shimmer 1.4s infinite',
          }}
        />
      )}

      {rendered && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={rendered.dataUrl}
          alt={`Page ${pageNum}`}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            opacity: isRendering ? 0.4 : 1,
            transition: 'opacity 0.18s ease',
            // Keep sub-pixel rendering sharp — prevents browser blurring the
            // high-DPR PNG down to CSS size
            imageRendering: 'auto',
            WebkitFontSmoothing: 'antialiased',
          } as React.CSSProperties}
          draggable={false}
        />
      )}

      {/* Page number badge */}
      <div
        style={{
          position: 'absolute',
          bottom: 8,
          right: 10,
          fontSize: 11,
          color: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.28)',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {pageNum}
      </div>
    </div>
  );
});

export default PDFPage;
