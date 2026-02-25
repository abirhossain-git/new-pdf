'use client';

import {
  useState,
  useRef,
  useCallback,
  useEffect,
} from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { usePDF } from '../hooks/usePDF';
import Toolbar from './Toolbar';
import ThumbnailSidebar from './ThumbnailSidebar';
import PDFPage from './PDFPage';
import UploadScreen from './UploadScreen';

const ZOOM_STEP = 0.2;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4.0;
const PAGE_GAP = 16;

export default function PDFReader() {
  const { pdfDoc, totalPages, isLoading, error, loadPDF, renderPage, renderThumbnail } = usePDF();

  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [rotation, setRotation] = useState(0);
  const [isDark, setIsDark] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isToolbarVisible, setIsToolbarVisible] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const readerRootRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinchRef = useRef<{ startDist: number; startScale: number } | null>(null);
  const tapStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const touchToggledRef = useRef(false);
  const scrollLastY = useRef(0);
  const scrollDelta = useRef(0);
  const isProgrammaticScroll = useRef(false);

  const showToolbar = useCallback(() => setIsToolbarVisible(true), []);

  // ── File upload ──────────────────────────────────────────────────────────
  const handleFile = useCallback(
    async (file: File) => {
      setIsUploading(true);
      setCurrentPage(1);
      setScale(1.2);
      setRotation(0);
      await loadPDF(file);
      setIsUploading(false);
    },
    [loadPDF]
  );

  // ── Page navigation ──────────────────────────────────────────────────────
  const scrollToPage = useCallback((pageNum: number) => {
    const el = scrollAreaRef.current?.querySelector(
      `[data-page="${pageNum}"]`
    ) as HTMLElement | null;
    if (el) {
      isProgrammaticScroll.current = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // clear flag after smooth scroll finishes (~800ms)
      setTimeout(() => { isProgrammaticScroll.current = false; }, 900);
    }
  }, []);

  const goToPage = useCallback(
    (page: number) => {
      const clamped = Math.max(1, Math.min(totalPages, page));
      setCurrentPage(clamped);
      setIsToolbarVisible(false);
      scrollToPage(clamped);
    },
    [totalPages, scrollToPage]
  );

  const handlePrev = useCallback(() => goToPage(currentPage - 1), [currentPage, goToPage]);
  const handleNext = useCallback(() => goToPage(currentPage + 1), [currentPage, goToPage]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); handlePrev(); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); handleNext(); }
      if ((e.key === '+' || e.key === '=') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setScale((s) => Math.min(MAX_ZOOM, +(s + ZOOM_STEP).toFixed(2))); }
      if (e.key === '-' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setScale((s) => Math.max(MIN_ZOOM, +(s - ZOOM_STEP).toFixed(2))); }
      if (e.key === 'Escape' && isFullscreen) { document.exitFullscreen?.(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlePrev, handleNext, isFullscreen]);

  // ── Zoom ─────────────────────────────────────────────────────────────────
  const handleZoomIn = useCallback(
    () => { showToolbar(); setScale((s) => Math.min(MAX_ZOOM, +(s + ZOOM_STEP).toFixed(2))); },
    [showToolbar]
  );
  const handleZoomOut = useCallback(
    () => { showToolbar(); setScale((s) => Math.max(MIN_ZOOM, +(s - ZOOM_STEP).toFixed(2))); },
    [showToolbar]
  );

  const handleZoomFit = useCallback(
    (mode: 'width' | 'page') => {
      showToolbar();
      if (!scrollAreaRef.current) return;
      const areaW = scrollAreaRef.current.clientWidth - 48; // padding
      const areaH = scrollAreaRef.current.clientHeight - 48;
      // A4-ish base at scale 1 ≈ 595 × 842 pts
      const baseW = 595;
      const baseH = 842;
      if (mode === 'width') {
        setScale(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(areaW / baseW).toFixed(3))));
      } else {
        const sw = areaW / baseW;
        const sh = areaH / baseH;
        setScale(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +Math.min(sw, sh).toFixed(3))));
      }
    },
    [showToolbar]
  );

  // ── Toolbar hide on scroll-down / show on scroll-up ─────────────────────
  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const onScroll = () => {
      if (isProgrammaticScroll.current) return;
      const y = el.scrollTop;
      const diff = y - scrollLastY.current;
      scrollLastY.current = y;
      // Always show when near the very top
      if (y < 10) {
        scrollDelta.current = 0;
        setIsToolbarVisible(true);
        return;
      }
      scrollDelta.current += diff;
      if (scrollDelta.current > 40) {
        scrollDelta.current = 0;
        setIsToolbarVisible(false);
      } else if (scrollDelta.current < -30) {
        scrollDelta.current = 0;
        setIsToolbarVisible(true);
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  // ── Mouse-wheel zoom (Ctrl/Cmd + scroll) ──────────────────────────────────
  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setScale((s) =>
          Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(s + delta).toFixed(3)))
        );
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // ── Pinch-to-zoom (touch) ─────────────────────────────────────────────
  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;

    const dist = (t: TouchList) => {
      const dx = t[0].clientX - t[1].clientX;
      const dy = t[0].clientY - t[1].clientY;
      return Math.hypot(dx, dy);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        // record potential tap
        tapStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
      } else if (e.touches.length === 2) {
        tapStartRef.current = null; // cancel tap on pinch
        pinchRef.current = { startDist: dist(e.touches), startScale: scale };
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const ratio = dist(e.touches) / pinchRef.current.startDist;
        const newScale = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, +(pinchRef.current.startScale * ratio).toFixed(3))
        );
        setScale(newScale);
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      pinchRef.current = null;
      if (tapStartRef.current && e.changedTouches.length >= 1) {
        const start = tapStartRef.current;
        tapStartRef.current = null;
        const dx = Math.abs(e.changedTouches[0].clientX - start.x);
        const dy = Math.abs(e.changedTouches[0].clientY - start.y);
        const dt = Date.now() - start.t;
        if (dx < 12 && dy < 12 && dt < 300) {
          // genuine tap — toggle toolbar and suppress the upcoming click
          touchToggledRef.current = true;
          setIsToolbarVisible((v) => !v);
        }
      } else {
        tapStartRef.current = null;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, [scale]);

  // ── Rotation ─────────────────────────────────────────────────────────────
  const handleRotate = useCallback(
    () => { showToolbar(); setRotation((r) => (r + 90) % 360); },
    [showToolbar]
  );

  // ── Dark mode ─────────────────────────────────────────────────────────────
  const handleToggleDark = useCallback(() => setIsDark((d) => !d), []);

  // ── Fullscreen ───────────────────────────────────────────────────────────
  const handleToggleFullscreen = useCallback(async () => {
    const el = readerRootRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch { /* Safari or older browsers */ }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ── Scroll -> current page tracking ─────────────────────────────────────
  const handlePageVisible = useCallback((pageNum: number) => {
    setCurrentPage(pageNum);
  }, []);

  // ── Determine render priority per page ──────────────────────────────────
  const getRenderPriority = useCallback(
    (pageNum: number): 'high' | 'normal' | 'low' => {
      const diff = Math.abs(pageNum - currentPage);
      if (diff === 0) return 'high';
      if (diff <= 2) return 'normal';
      return 'low';
    },
    [currentPage]
  );

  // ── Init: set fit-page scale after PDF loads ────────────────────────────
  useEffect(() => {
    if (pdfDoc && scrollAreaRef.current) {
      const areaW = scrollAreaRef.current.clientWidth - 48;
      const areaH = scrollAreaRef.current.clientHeight - 48;
      const sw = areaW / 595;
      const sh = areaH / 842;
      const fitted = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +Math.min(sw, sh).toFixed(3)));
      setScale(fitted);
    }
  }, [pdfDoc]);

  // ── Scroll-area background & styles ──────────────────────────────────────
  const scrollBg = isDark ? '#141416' : '#e8eaed';

  // ── Render ───────────────────────────────────────────────────────────────
  if (!pdfDoc && !isLoading && !isUploading) {
    return (
      <div
        ref={readerRootRef}
        style={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column' }}
      >
        <UploadScreen isDark={isDark} onFile={handleFile} />
      </div>
    );
  }

  return (
    <div
      ref={readerRootRef}
      style={{
        width: '100%',
        height: '100vh',
        position: 'relative',
        background: isDark ? '#0f0f10' : '#f0f2f5',
        color: isDark ? '#e5e5e5' : '#1f2937',
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* ── Floating toolbar overlay ─────────────────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: `translateX(-50%) translateY(${isToolbarVisible ? '0' : '-160%'})`,
          transition: 'transform 0.28s cubic-bezier(0.4,0,0.2,1)',
          willChange: 'transform',
          width: 'calc(100% - 32px)',
          maxWidth: 860,
          zIndex: 40,
          borderRadius: 8,
          overflow: 'hidden',
          boxShadow: isDark
            ? '0 8px 32px rgba(0,0,0,0.65), 0 2px 8px rgba(0,0,0,0.45)'
            : '0 8px 32px rgba(0,0,0,0.14), 0 2px 8px rgba(0,0,0,0.08)',
        }}
      >
        <Toolbar
          totalPages={totalPages}
          currentPage={currentPage}
          scale={scale}
          rotation={rotation}
          isDark={isDark}
          isFullscreen={isFullscreen}
          isSidebarOpen={isSidebarOpen}
          isLoading={isLoading || isUploading}
          pdfDoc={pdfDoc}
          renderThumbnail={renderThumbnail}
          onToggleSidebar={() => { showToolbar(); setIsSidebarOpen((o) => !o); }}
          onPrevPage={handlePrev}
          onNextPage={handleNext}
          onGoToPage={goToPage}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomFit={handleZoomFit}
          onRotate={handleRotate}
          onToggleDark={handleToggleDark}
          onToggleFullscreen={handleToggleFullscreen}
        />
      </div>

      {/* ── Full-height body: sidebar + scroll area ──────────────────────── */}
      <div
        data-toolbar-visible={isToolbarVisible}
        style={{ position: 'absolute', inset: 0, display: 'flex', overflow: 'hidden' }}
      >
        {/* Thumbnail sidebar */}
        {pdfDoc && (
          <ThumbnailSidebar
            doc={pdfDoc}
            totalPages={totalPages}
            currentPage={currentPage}
            isDark={isDark}
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onPageClick={(p) => { goToPage(p); if (window.innerWidth < 640) setIsSidebarOpen(false); }}
            renderThumbnail={renderThumbnail}
          />
        )}

        {/* Main scroll area */}
        <div
          ref={scrollAreaRef}
          onClick={() => {
            // touch devices fire touchend (which already toggled) then a synthetic click
            // suppress that click to avoid double-toggle
            if (touchToggledRef.current) { touchToggledRef.current = false; return; }
            setIsToolbarVisible((v) => !v);
          }}
          style={{
            flex: 1,
            overflowY: 'auto',
            overflowX: 'auto',
            background: scrollBg,
            position: 'relative',
            WebkitOverflowScrolling: 'touch',
            scrollBehavior: 'smooth',
          }}
        >
          {(isLoading || isUploading) ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                gap: 16,
              }}
            >
              <div className="pdf-spinner" />
              <p style={{ color: isDark ? '#888' : '#666', fontSize: 14 }}>
                Loading PDF…
              </p>
            </div>
          ) : error ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                padding: 24,
              }}
            >
              <div
                style={{
                  background: isDark ? '#1a1a1e' : '#fff',
                  border: '1px solid #ef444444',
                  borderRadius: 12,
                  padding: '20px 28px',
                  textAlign: 'center',
                  maxWidth: 380,
                }}
              >
                <p style={{ color: '#ef4444', fontWeight: 600, marginBottom: 8 }}>Error loading PDF</p>
                <p style={{ color: isDark ? '#888' : '#666', fontSize: 13 }}>{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  style={{
                    marginTop: 16,
                    padding: '8px 20px',
                    background: '#3b82f6',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 8,
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  Try again
                </button>
              </div>
            </div>
          ) : pdfDoc ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '80px 24px 24px',
                gap: PAGE_GAP,
                minHeight: '100%',
              }}
            >
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <PDFPage
                  key={pageNum}
                  doc={pdfDoc}
                  pageNum={pageNum}
                  scale={scale}
                  rotation={rotation}
                  isDark={isDark}
                  onVisible={handlePageVisible}
                  renderPage={renderPage}
                  renderPriority={getRenderPriority(pageNum)}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
