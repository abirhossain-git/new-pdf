'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface ToolbarProps {
  totalPages: number;
  currentPage: number;
  scale: number;
  rotation: number;
  isDark: boolean;
  isFullscreen: boolean;
  isSidebarOpen: boolean;
  isLoading: boolean;
  pdfDoc: PDFDocumentProxy | null;
  renderThumbnail: (doc: PDFDocumentProxy, pageNum: number) => Promise<string | null>;
  onToggleSidebar: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onGoToPage: (page: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: (mode: 'width' | 'page') => void;
  onRotate: () => void;
  onToggleDark: () => void;
  onToggleFullscreen: () => void;
}

export default function Toolbar({
  totalPages,
  currentPage,
  scale,
  rotation,
  isDark,
  isFullscreen,
  isSidebarOpen,
  isLoading,
  pdfDoc,
  renderThumbnail,
  onToggleSidebar,
  onPrevPage,
  onNextPage,
  onGoToPage,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onRotate,
  onToggleDark,
  onToggleFullscreen,
}: ToolbarProps) {
  const [pageInput, setPageInput] = useState('');
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const pageInputRef = useRef<HTMLInputElement>(null);
  const thumbPageRef = useRef<number>(-1);

  useEffect(() => {
    if (!pdfDoc) { setThumbUrl(null); return; }
    if (thumbPageRef.current === currentPage) return;
    thumbPageRef.current = currentPage;
    renderThumbnail(pdfDoc, currentPage).then((url) => {
      if (thumbPageRef.current === currentPage) setThumbUrl(url);
    });
  }, [pdfDoc, currentPage, renderThumbnail]);

  const handlePageSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const num = parseInt(pageInput, 10);
      if (!isNaN(num) && num >= 1 && num <= totalPages) {
        onGoToPage(num);
      }
      setPageInput('');
      pageInputRef.current?.blur();
    },
    [pageInput, totalPages, onGoToPage]
  );

  const bg = isDark ? '#1c1c1e' : '#ffffff';
  const border = isDark ? '#333' : '#e5e7eb';
  const text = isDark ? '#e5e5e5' : '#1f2937';
  const mutedText = isDark ? '#888' : '#9ca3af';
  const btnHover = isDark ? '#2a2a2e' : '#f3f4f6';
  const divider = isDark ? '#2a2a2e' : '#e5e7eb';

  const iconBtn = (
    title: string,
    onClick: () => void,
    children: React.ReactNode,
    disabled = false,
    active = false,
  ) => (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="toolbar-btn"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 34,
        height: 34,
        borderRadius: 7,
        border: 'none',
        background: active ? (isDark ? '#3b82f622' : '#dbeafe') : 'transparent',
        color: disabled ? mutedText : active ? '#3b82f6' : text,
        cursor: disabled ? 'not-allowed' : 'pointer',
        flexShrink: 0,
        transition: 'background 0.15s ease, color 0.15s ease',
        opacity: disabled ? 0.5 : 1,
      }}
      onMouseEnter={(e) => {
        if (!disabled) (e.currentTarget as HTMLElement).style.background = active ? (isDark ? '#3b82f630' : '#bfdbfe') : btnHover;
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.background = active ? (isDark ? '#3b82f622' : '#dbeafe') : 'transparent';
      }}
    >
      {children}
    </button>
  );

  const Divider = () => (
    <div style={{ width: 1, height: 22, background: divider, flexShrink: 0, alignSelf: 'center' }} />
  );

  const rowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    padding: '0 8px',
    boxSizing: 'border-box',
    height: 50,
    flexShrink: 0,
    gap: 4,
  };

  const rowGroup: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  };

  return (
    <div
      className="toolbar"
      style={{
        display: 'flex',
        flexDirection: 'row',
        background: bg,
        width: '100%',
        alignItems: 'stretch',
      }}
    >
      {/* ── Full-height thumbnail on the far left ── */}
      {thumbUrl && (
        <div style={{
          flexShrink: 0,
          width: 72,
          position: 'relative',
          overflow: 'hidden',
          borderRight: `1px solid ${border}`,
          background: isDark ? '#111' : '#f0f0f0',
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbUrl} alt="page" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </div>
      )}

      {/* ── Two-row content ── */}
      <div className="toolbar-rows" style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
      {/* ── Row 1: [Sidebar | Nav] ── [Dark mode] ── */}
      <div className="toolbar-row" style={rowStyle}>
        {/* Group 1: sidebar toggle */}
        <div style={rowGroup}>
          {iconBtn(
            isSidebarOpen ? 'Close thumbnails' : 'Open thumbnails',
            onToggleSidebar,
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="18" rx="1" />
              <line x1="14" y1="7" x2="21" y2="7" />
              <line x1="14" y1="12" x2="21" y2="12" />
              <line x1="14" y1="17" x2="21" y2="17" />
            </svg>,
            false,
            isSidebarOpen
          )}
        </div>

        {/* Group 2: navigation */}
        <div style={rowGroup}>
          {iconBtn('Previous page', onPrevPage,
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>,
            currentPage <= 1 || isLoading
          )}
          <form
            onSubmit={handlePageSubmit}
            style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
          >
            <input
              ref={pageInputRef}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={pageInput}
              placeholder={String(currentPage)}
              onChange={(e) => setPageInput(e.target.value)}
              onFocus={() => setPageInput(String(currentPage))}
              onBlur={() => setPageInput('')}
              style={{
                width: 40,
                height: 30,
                textAlign: 'center',
                fontSize: 13,
                fontWeight: 600,
                background: isDark ? '#2a2a2e' : '#f9fafb',
                border: `1px solid ${border}`,
                borderRadius: 6,
                color: text,
                outline: 'none',
                padding: '0 4px',
              }}
              aria-label="Current page"
            />
            <span style={{ fontSize: 13, color: mutedText, userSelect: 'none', flexShrink: 0 }}>
              / {totalPages}
            </span>
          </form>
          {iconBtn('Next page', onNextPage,
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>,
            currentPage >= totalPages || isLoading
          )}
        </div>

        {/* Group 3: dark mode */}
        <div style={rowGroup}>
          {iconBtn(isDark ? 'Light mode' : 'Dark mode', onToggleDark,
            isDark ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            ),
            false,
            isDark
          )}
        </div>
      </div>

      {/* Row divider */}
      <div className="toolbar-row-divider" style={{ height: 1, background: divider, margin: '0 8px' }} />

      {/* ── Row 2 ── */}
      <div className="toolbar-row" style={{ ...rowStyle, height: 46 }}>
        {/* Rotate */}
        <div style={rowGroup}>
          {iconBtn('Rotate clockwise', onRotate,
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 2v6h-6" />
              <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
              <path d="M3 22v-6h6" />
              <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
            </svg>
          )}
        </div>

        {/* Zoom group */}
        <div style={rowGroup}>
          {iconBtn('Zoom out', onZoomOut,
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>,
            scale <= 0.25
          )}
          <button
            title={`Zoom: ${Math.round(scale * 100)}%`}
            onClick={() => onZoomFit('width')}
            style={{
              height: 30, minWidth: 52, padding: '0 6px',
              fontSize: 12, fontWeight: 600,
              background: isDark ? '#2a2a2e' : '#f9fafb',
              border: `1px solid ${border}`,
              borderRadius: 6, color: text, cursor: 'pointer', flexShrink: 0,
            }}
          >
            {Math.round(scale * 100)}%
          </button>
          {iconBtn('Zoom in', onZoomIn,
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
              <line x1="11" y1="8" x2="11" y2="14" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>,
            scale >= 4
          )}
        </div>

        <div className="toolbar-fit-buttons" style={rowGroup}>
          <button
            title="Fit to width"
            onClick={() => onZoomFit('width')}
            style={{
              height: 28, padding: '0 9px', fontSize: 11, fontWeight: 600,
              background: 'transparent', border: `1px solid ${border}`,
              borderRadius: 6, color: text, cursor: 'pointer', flexShrink: 0,
              letterSpacing: '0.02em', transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = btnHover; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            Width
          </button>
        </div>
        {/* Page fit – hidden on mobile */}
        <div className="toolbar-fit-buttons" style={rowGroup}>
          <button
            title="Fit to page"
            onClick={() => onZoomFit('page')}
            style={{
              height: 28, padding: '0 9px', fontSize: 11, fontWeight: 600,
              background: 'transparent', border: `1px solid ${border}`,
              borderRadius: 6, color: text, cursor: 'pointer', flexShrink: 0,
              letterSpacing: '0.02em', transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = btnHover; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            Page
          </button>
        </div>

        {/* Fullscreen */}
        <div style={rowGroup}>
          {iconBtn(isFullscreen ? 'Exit fullscreen' : 'Fullscreen', onToggleFullscreen,
            isFullscreen ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="8 3 3 3 3 8" /><polyline points="21 8 21 3 16 3" />
                <polyline points="3 16 3 21 8 21" /><polyline points="16 21 21 21 21 16" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            )
          )}
        </div>
      </div>
      </div>{/* end two-row content */}
    </div>
  );
}
