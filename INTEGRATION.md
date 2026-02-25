# PDF Viewer — Integration Guide

A complete step-by-step guide for dropping this PDF viewer into an **existing Next.js project** (App Router, TypeScript, Tailwind CSS v4).

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Install Dependencies](#2-install-dependencies)
3. [Copy the Worker File](#3-copy-the-worker-file)
4. [Add the Canvas Stub](#4-add-the-canvas-stub)
5. [Update next.config.ts](#5-update-nextconfigts)
6. [Copy the Source Files](#6-copy-the-source-files)
7. [Add Required CSS](#7-add-required-css)
8. [Use the Component](#8-use-the-component)
9. [Folder Structure After Integration](#9-folder-structure-after-integration)
10. [Feature Reference](#10-feature-reference)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Prerequisites

| Requirement | Version |
|---|---|
| Next.js | 14 or 15+ (App Router) |
| React | 18 or 19 |
| TypeScript | 5+ |
| Tailwind CSS | v4 (`@tailwindcss/postcss`) |

> **Pages Router?** The components use `'use client'` and browser APIs. They work with Pages Router too — just remove the `'use client'` directives and make sure you're not Server-Side Rendering them (`dynamic(() => import(...), { ssr: false })`).

---

## 2. Install Dependencies

Only one runtime dependency is needed:

```bash
npm install pdfjs-dist
```

> `pdfjs-dist` is Mozilla's PDF.js library — it does all the heavy lifting of parsing and rendering PDFs in the browser via a Web Worker.

---

## 3. Copy the Worker File

The PDF rendering runs inside a Web Worker. Copy the pre-built worker from `node_modules` into your project's `/public` directory so it is served as a static file:

### Option A — npm script (recommended)

Add this one-liner to your `package.json` scripts and run it after every `npm install`:

```json
{
  "scripts": {
    "copy-worker": "node -e \"require('fs').copyFileSync(require.resolve('pdfjs-dist/build/pdf.worker.min.mjs'), 'public/pdf.worker.min.mjs')\"",
    "postinstall": "npm run copy-worker"
  }
}
```

Then run it once now:

```bash
npm run copy-worker
```

### Option B — Manual copy

```bash
# Windows (PowerShell)
Copy-Item "node_modules/pdfjs-dist/build/pdf.worker.min.mjs" -Destination "public/pdf.worker.min.mjs"

# macOS / Linux
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs
```

After this, your `public/` folder must contain `pdf.worker.min.mjs`.

---

## 4. Add the Canvas Stub

`pdfjs-dist` has an optional dependency on the Node.js `canvas` package which is **not needed** in the browser. Create a stub file at the **root of your project** to silence the bundler warning:

**`empty-module.js`** (project root)
```js
// Stub to prevent canvas from being bundled (browser doesn't need it)
module.exports = {};
```

---

## 5. Update `next.config.ts`

Tell both the Webpack and Turbopack bundlers to replace any `canvas` import with the empty stub:

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack (Next.js 15+ default dev server)
  turbopack: {
    resolveAlias: {
      canvas: './empty-module.js',
    },
  },
  // Webpack (used for production builds and Next.js 14)
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };
    return config;
  },
};

export default nextConfig;
```

> If you're on **Next.js 14** (no Turbopack) you only strictly need the `webpack` block. Adding both doesn't hurt.

---

## 6. Copy the Source Files

Copy these **6 files** from this project into your codebase:

| Source file | Destination in your project |
|---|---|
| `app/hooks/usePDF.ts` | `app/hooks/usePDF.ts` (or any path you prefer) |
| `app/components/PDFReader.tsx` | `app/components/PDFReader.tsx` |
| `app/components/PDFPage.tsx` | `app/components/PDFPage.tsx` |
| `app/components/Toolbar.tsx` | `app/components/Toolbar.tsx` |
| `app/components/ThumbnailSidebar.tsx` | `app/components/ThumbnailSidebar.tsx` |
| `app/components/UploadScreen.tsx` | `app/components/UploadScreen.tsx` |

> If you place the files in a different directory, update the relative imports inside each file accordingly. For example, `PDFReader.tsx` imports:
> ```ts
> import { usePDF } from '../hooks/usePDF';
> import Toolbar from './Toolbar';
> import ThumbnailSidebar from './ThumbnailSidebar';
> import PDFPage from './PDFPage';
> import UploadScreen from './UploadScreen';
> ```

---

## 7. Add Required CSS

The viewer relies on a set of CSS rules for animations, the toolbar layout, and responsive behaviour. Add the following to your **global CSS file** (e.g. `app/globals.css`):

```css
/* ── PDF Viewer styles ──────────────────────────────────────────────────── */

/* Toolbar: collapse two rows into one on desktop */
@media (min-width: 641px) {
  .toolbar-rows {
    flex-direction: row !important;
    align-items: center !important;
    height: 50px;
    justify-content: space-between;
    padding: 0 8px;
    box-sizing: border-box;
  }
  .toolbar-row {
    display: contents !important;
  }
  .toolbar-row-divider {
    display: none !important;
  }
}

/* Hide width/page fit buttons on very small screens */
@media (max-width: 640px) {
  .toolbar-fit-buttons {
    display: none !important;
  }
}

/* Hide toolbar spacer and desktop dividers on mobile */
@media (max-width: 720px) {
  .toolbar-spacer {
    display: none !important;
  }
  .toolbar-divider-desktop {
    display: none !important;
  }

  /* Thumbnail pinned at the left edge of the toolbar */
  .toolbar-thumb {
    position: absolute !important;
    left: 4px !important;
    top: 0 !important;
    height: 100% !important;
    width: auto !important;
    aspect-ratio: 210 / 297;
    margin: 0 !important;
    border-radius: 0 !important;
    border-top: none !important;
    border-bottom: none !important;
    border-left: none !important;
    border-right: 1px solid rgba(128, 128, 128, 0.25) !important;
    z-index: 5;
    box-shadow: 2px 0 6px rgba(0,0,0,0.14) !important;
  }
  .toolbar-thumb img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .toolbar-row-main {
    flex: 1 0 100%;
    padding-left: 80px;
    border-bottom: 1px solid rgba(128,128,128,0.15);
  }
  .toolbar-row-secondary {
    flex: 1 0 100%;
    height: 44px !important;
    padding-left: 80px;
    padding-bottom: 2px;
  }
  .toolbar-fit-btn {
    display: none !important;
  }
}

/* Thumbnail sidebar: slide over full height on mobile */
@media (max-width: 639px) {
  .thumbnail-sidebar {
    position: absolute !important;
    top: 0 !important;
    height: 100% !important;
    z-index: 50 !important;
    box-shadow: 4px 0 24px rgba(0,0,0,0.25);
  }
  .thumbnail-overlay {
    display: block !important;
    position: absolute !important;
    inset: 0;
    z-index: 49 !important;
  }
}

/* Hide toolbar's own scrollbar on mobile */
.toolbar {
  scrollbar-width: none;
}
.toolbar::-webkit-scrollbar {
  display: none;
}

/* Shimmer skeleton animation (shown while page renders) */
@keyframes shimmer {
  0%   { background-position: -200% 0; }
  100% { background-position:  200% 0; }
}

/* Loading spinner */
.pdf-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(59, 130, 246, 0.2);
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Subtle hover shadow on each page */
.pdf-page-wrapper {
  transition: box-shadow 0.2s ease;
}
.pdf-page-wrapper:hover {
  box-shadow: 0 6px 30px rgba(0,0,0,0.22) !important;
}

/* Custom slim scrollbar for the page area */
::-webkit-scrollbar        { width: 8px; height: 8px; }
::-webkit-scrollbar-track  { background: transparent; }
::-webkit-scrollbar-thumb  { background: rgba(128,128,128,0.35); border-radius: 99px; border: 2px solid transparent; background-clip: padding-box; }
::-webkit-scrollbar-thumb:hover { background: rgba(128,128,128,0.55); border: 2px solid transparent; background-clip: padding-box; }
::-webkit-scrollbar-corner { background: transparent; }
```

> **Tailwind CSS** must already be set up in your project (`@import "tailwindcss"` in your globals). The components themselves use only inline styles — Tailwind is only required if your global CSS uses the Tailwind import.

---

## 8. Use the Component

`PDFReader` is a self-contained, full-page component. Drop it wherever you need a PDF viewer.

### As a dedicated page

```tsx
// app/pdf/page.tsx
import PDFReader from '@/components/PDFReader';

export default function PDFPage() {
  return <PDFReader />;
}
```

### Inside an existing page (fixed overlay / modal)

If you want it to occupy a section of your layout rather than the full viewport, wrap it in a sized container:

```tsx
// app/dashboard/page.tsx
import PDFReader from '@/components/PDFReader';

export default function Dashboard() {
  return (
    <main>
      <h1>Dashboard</h1>

      {/* PDF viewer in a fixed-height panel */}
      <div style={{ width: '100%', height: '80vh', position: 'relative' }}>
        <PDFReader />
      </div>
    </main>
  );
}
```

> `PDFReader` sizes itself to `100%` width and `100vh` height by default. When placed inside a sized container, override `height: 100vh` to `height: 100%` in `PDFReader.tsx` line ~301:
> ```tsx
> style={{ width: '100%', height: '100%', ... }}
> ```

### Open a specific PDF programmatically (skip the upload screen)

If you already have the PDF as a `File` object (e.g. from your own file picker or fetched from a URL), you can expose `loadPDF` from `usePDF` and call it directly, or extend `PDFReader` to accept an optional `initialFile` prop:

```tsx
// Minimal example — load a PDF from a URL on mount
'use client';
import { useEffect, useRef } from 'react';
import { usePDF } from '@/hooks/usePDF';

export function usePDFFromUrl(url: string) {
  const { loadPDF, ...rest } = usePDF();
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    fetch(url)
      .then((r) => r.blob())
      .then((blob) => loadPDF(new File([blob], 'document.pdf', { type: 'application/pdf' })));
  }, [url, loadPDF]);

  return rest;
}
```

---

## 9. Folder Structure After Integration

```
your-next-app/
├── empty-module.js              ← canvas stub (step 4)
├── next.config.ts               ← updated (step 5)
├── public/
│   └── pdf.worker.min.mjs       ← copied worker (step 3)
├── app/
│   ├── globals.css              ← PDF CSS added (step 7)
│   ├── hooks/
│   │   └── usePDF.ts            ← PDF engine hook
│   └── components/
│       ├── PDFReader.tsx        ← main viewer component
│       ├── PDFPage.tsx          ← single page renderer
│       ├── Toolbar.tsx          ← floating toolbar
│       ├── ThumbnailSidebar.tsx ← page thumbnail panel
│       └── UploadScreen.tsx     ← drag-and-drop upload UI
```

---

## 10. Feature Reference

| Feature | Details |
|---|---|
| **File input** | Drag-and-drop or click-to-browse — accepts `.pdf` files only |
| **Page rendering** | Canvas → PNG data URL; HiDPI/Retina aware (renders at `devicePixelRatio × scale`) |
| **Caching** | Rendered pages and thumbnails are cached in memory; re-renders only on zoom/rotation change |
| **Lazy rendering** | Pages outside the viewport use `IntersectionObserver` — only visible ± 400 px are rendered |
| **Zoom** | Buttons (+/−), `Ctrl/Cmd + scroll`, pinch-to-zoom on touch • Range: 25 % – 400 % |
| **Fit modes** | "Fit Width" and "Fit Page" auto-calculate the correct scale for the current viewport |
| **Rotation** | 90° clockwise per click, all pages rotate together |
| **Thumbnail sidebar** | Lazy-loads thumbnails at 40% scale (WebP when supported, PNG fallback) |
| **Dark mode** | Toggle button — inverts backgrounds, no page content is modified |
| **Fullscreen** | Uses native `Fullscreen API`; tracks state for correct icon |
| **Keyboard shortcuts** | `←/↑` prev page, `→/↓` next page, `Ctrl/Cmd +/-` zoom, `Esc` exit fullscreen |
| **Toolbar auto-hide** | Slides up when scrolling down; slides back on scroll up or tap |
| **Touch tap** | Single tap toggles the toolbar |
| **Error handling** | Shows an inline error card if the PDF fails to load, with a "Try again" reload button |

---

## 11. Troubleshooting

### `Error: Cannot find module 'canvas'`
You forgot to create `empty-module.js` (step 4) or to add the webpack alias in `next.config.ts` (step 5).

### Worker fails to load / `Setting up fake worker`
The file `public/pdf.worker.min.mjs` is missing. Re-run the copy script from step 3. Check that the file exists at the root of your `public/` folder.

### Blank pages / shimmer never resolves
- Open DevTools → Console and look for pdfjs errors.
- Confirm the worker loaded: you should see no `fake worker` warning.
- Check that the `canvas` alias is working: `canvas: false` in webpack or `canvas: './empty-module.js'` in Turbopack.

### `'use client'` boundary error
All six files already have `'use client'` at the top. If your import chain passes through a Server Component, Next.js may complain. Wrap the import with `dynamic`:
```ts
import dynamic from 'next/dynamic';
const PDFReader = dynamic(() => import('@/components/PDFReader'), { ssr: false });
```

### Shimmer animation not playing
The `@keyframes shimmer` and `@keyframes spin` rules must be present in your global CSS (step 7). They won't work if scoped with CSS Modules.

### TypeScript error on `pdfjs-dist` types
Make sure `pdfjs-dist` is listed as a direct dependency (not just devDependency) and that your `tsconfig.json` includes the relevant paths. The components import `PDFDocumentProxy` from `'pdfjs-dist'` — this type is included in the package itself; no `@types/` package is needed.

### Viewer height is wrong inside a flex/grid layout
`PDFReader` uses `height: 100vh`. Place it in a container with an **explicit height** and change the root `div` style inside `PDFReader.tsx` to `height: 100%`:
```tsx
// PDFReader.tsx ~line 301
style={{ width: '100%', height: '100%', ... }}
// and the upload fallback ~line 293
style={{ width: '100%', height: '100%', ... }}
```
