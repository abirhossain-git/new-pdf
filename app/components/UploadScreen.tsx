'use client';

import { useRef, useState, useCallback } from 'react';

interface UploadScreenProps {
  isDark: boolean;
  onFile: (file: File) => void;
}

export default function UploadScreen({ isDark, onFile }: UploadScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndLoad = useCallback(
    (file: File) => {
      if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
        setError('Please select a valid PDF file.');
        return;
      }
      setError(null);
      onFile(file);
    },
    [onFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) validateAndLoad(file);
    },
    [validateAndLoad]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) validateAndLoad(file);
    },
    [validateAndLoad]
  );

  const bg = isDark ? '#0f0f10' : '#f8fafc';
  const card = isDark ? '#1a1a1e' : '#ffffff';
  const border = isDark ? '#2a2a2e' : '#e5e7eb';
  const text = isDark ? '#e5e5e5' : '#1f2937';
  const muted = isDark ? '#666' : '#9ca3af';
  const accent = '#3b82f6';
  const dropBg = isDark ? '#1e2435' : '#eff6ff';
  const dropBorder = isDark ? '#3b82f6' : '#93c5fd';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: bg,
        padding: 24,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          background: card,
          borderRadius: 20,
          border: `1px solid ${border}`,
          boxShadow: isDark
            ? '0 20px 60px rgba(0,0,0,0.5)'
            : '0 20px 60px rgba(0,0,0,0.08)',
          padding: '48px 40px',
          textAlign: 'center',
        }}
      >
        {/* Logo / Icon */}
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 18,
            background: isDark ? '#1e2b4a' : '#dbeafe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 24px',
          }}
        >
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        </div>

        <h1
          style={{
            fontSize: 26,
            fontWeight: 700,
            color: text,
            marginBottom: 8,
            letterSpacing: '-0.02em',
          }}
        >
          PDF Reader
        </h1>
        <p style={{ fontSize: 14, color: muted, marginBottom: 32, lineHeight: 1.6 }}>
          Upload any PDF to start reading with a premium experience.
          <br />Supports zoom, rotation, dark mode & more.
        </p>

        {/* Drop zone */}
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${isDragging ? accent : dropBorder}`,
            borderRadius: 14,
            padding: '32px 20px',
            background: isDragging ? dropBg : 'transparent',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            transform: isDragging ? 'scale(1.01)' : 'scale(1)',
          }}
        >
          <div style={{ marginBottom: 12 }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={isDragging ? accent : muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto', display: 'block', transition: 'stroke 0.2s ease' }}>
              <polyline points="16 16 12 12 8 16" />
              <line x1="12" y1="12" x2="12" y2="21" />
              <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
            </svg>
          </div>
          <p style={{ fontSize: 15, fontWeight: 600, color: isDragging ? accent : text, marginBottom: 4 }}>
            {isDragging ? 'Drop your PDF here' : 'Drag & drop PDF here'}
          </p>
          <p style={{ fontSize: 13, color: muted }}>or click to browse files</p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleChange}
            style={{ display: 'none' }}
          />
        </div>

        {error && (
          <p style={{ fontSize: 13, color: '#ef4444', marginTop: 12 }}>{error}</p>
        )}

        <div style={{ marginTop: 24, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          {['Smooth Scrolling', 'Pinch Zoom', 'Dark Mode', 'Fullscreen'].map((feat) => (
            <span
              key={feat}
              style={{
                fontSize: 11,
                fontWeight: 500,
                padding: '4px 10px',
                borderRadius: 20,
                background: isDark ? '#1e2435' : '#eff6ff',
                color: accent,
                border: `1px solid ${dropBorder}`,
                userSelect: 'none',
              }}
            >
              ✦ {feat}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
