'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface ThumbnailSidebarProps {
  doc: PDFDocumentProxy;
  totalPages: number;
  currentPage: number;
  isDark: boolean;
  isOpen: boolean;
  onClose: () => void;
  onPageClick: (page: number) => void;
  renderThumbnail: (doc: PDFDocumentProxy, pageNum: number) => Promise<string | null>;
}

export default function ThumbnailSidebar({
  doc,
  totalPages,
  currentPage,
  isDark,
  isOpen,
  onClose,
  onPageClick,
  renderThumbnail,
}: ThumbnailSidebarProps) {
  const [thumbs, setThumbs] = useState<Map<number, string>>(new Map());
  const observerRef = useRef<IntersectionObserver | null>(null);
  const renderingRef = useRef<Set<number>>(new Set());
  const loadedPagesRef = useRef<Set<number>>(new Set());
  const sidebarRef = useRef<HTMLDivElement>(null);
  const currentPageRef = useRef<HTMLDivElement>(null);

  const loadThumb = useCallback(
    async (pageNum: number) => {
      if (renderingRef.current.has(pageNum)) return;
      if (loadedPagesRef.current.has(pageNum)) return;
      renderingRef.current.add(pageNum);
      const dataUrl = await renderThumbnail(doc, pageNum);
      if (dataUrl) {
        loadedPagesRef.current.add(pageNum);
        setThumbs((prev) => {
          const next = new Map(prev);
          next.set(pageNum, dataUrl);
          return next;
        });
      }
      renderingRef.current.delete(pageNum);
    },
    [doc, renderThumbnail]
  );

  // Observe thumbnail placeholders - only recreate when sidebar opens/closes
  useEffect(() => {
    if (!isOpen) return;
    const loadThumbIfNeeded = (entry: IntersectionObserverEntry) => {
      if (entry.isIntersecting) {
        const page = Number(entry.target.getAttribute('data-page'));
        if (page) loadThumb(page);
      }
    };
    observerRef.current?.disconnect();
    observerRef.current = new IntersectionObserver(
      (entries) => entries.forEach(loadThumbIfNeeded),
      { rootMargin: '400px 0px', threshold: 0 }
    );
    const items = sidebarRef.current?.querySelectorAll('[data-page]');
    items?.forEach((el) => observerRef.current?.observe(el));
    return () => observerRef.current?.disconnect();
  }, [isOpen, loadThumb]);

  // Scroll current page thumbnail into view
  useEffect(() => {
    if (isOpen && currentPageRef.current) {
      currentPageRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentPage, isOpen]);

  const bg = isDark ? '#1a1a1a' : '#f5f5f5';
  const border = isDark ? '#333' : '#e0e0e0';
  const text = isDark ? '#ccc' : '#555';
  const activeBg = isDark ? '#2563eb22' : '#dbeafe';
  const activeBorder = '#3b82f6';

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="thumbnail-overlay"
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            zIndex: 40,
            display: 'none',
          }}
        />
      )}

      <div
        ref={sidebarRef}
        className="thumbnail-sidebar"
        style={{
          width: isOpen ? 200 : 0,
          minWidth: isOpen ? 200 : 0,
          background: bg,
          borderRight: `1px solid ${border}`,
          overflowY: isOpen ? 'auto' : 'hidden',
          transition: 'width 0.25s cubic-bezier(0.4,0,0.2,1), min-width 0.25s cubic-bezier(0.4,0,0.2,1)',
          flexShrink: 0,
          position: 'relative',
          zIndex: 10,
          overflowX: 'hidden',
        }}
      >
        {isOpen && (
          <div style={{ padding: '12px 8px', paddingTop: 8 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: text,
                marginBottom: 10,
                paddingLeft: 4,
              }}
            >
              Pages ({totalPages})
            </div>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
              const isActive = pageNum === currentPage;
              return (
                <div
                  key={pageNum}
                  data-page={pageNum}
                  ref={isActive ? currentPageRef : undefined}
                  onClick={() => onPageClick(pageNum)}
                  style={{
                    cursor: 'pointer',
                    marginBottom: 8,
                    padding: '6px 6px 4px',
                    borderRadius: 6,
                    border: `2px solid ${isActive ? activeBorder : 'transparent'}`,
                    background: isActive ? activeBg : 'transparent',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '210 / 297',
                      background: isDark ? '#2a2a2a' : '#e8e8e8',
                      borderRadius: 3,
                      overflow: 'hidden',
                      position: 'relative',
                    }}
                  >
                    {thumbs.has(pageNum) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbs.get(pageNum)}
                        alt={`Page ${pageNum}`}
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                        draggable={false}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          background: isDark
                            ? 'linear-gradient(90deg, #2a2a2a 25%, #333 50%, #2a2a2a 75%)'
                            : 'linear-gradient(90deg, #eee 25%, #e4e4e4 50%, #eee 75%)',
                          backgroundSize: '200% 100%',
                          animation: 'shimmer 1.5s infinite',
                        }}
                      />
                    )}
                  </div>
                  <div
                    style={{
                      textAlign: 'center',
                      fontSize: 10,
                      marginTop: 3,
                      color: isActive ? activeBorder : text,
                      fontWeight: isActive ? 600 : 400,
                    }}
                  >
                    {pageNum}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
