import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

export interface ZoomableImageItem {
  src: string;
  alt: string;
  caption?: string;
}

interface ImageZoomModalProps {
  isOpen: boolean;
  images: ZoomableImageItem[];
  initialIndex?: number;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const FALLBACK_ART_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="#292524"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#A8A29E" font-family="Georgia, serif" font-size="28">Articulate Art</text></svg>'
  );

export function ImageZoomModal({
  isOpen,
  images,
  initialIndex = 0,
  title,
  subtitle,
  onClose,
}: ImageZoomModalProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);

  const safeIndex = images.length > 0 ? Math.min(Math.max(0, activeIndex), images.length - 1) : 0;
  const currentImage = images[safeIndex];

  const resetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const clampPan = useCallback((nextX: number, nextY: number, targetScale: number) => {
    if (targetScale <= 1) return { x: 0, y: 0 };
    const rect = viewportRef.current?.getBoundingClientRect();
    const maxX = rect ? (rect.width * (targetScale - 1)) / 2 : 400;
    const maxY = rect ? (rect.height * (targetScale - 1)) / 2 : 400;
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }, []);

  const applyScale = useCallback(
    (nextScale: number) => {
      const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number(nextScale.toFixed(2))));
      setScale(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan]
  );

  const goToIndex = useCallback(
    (idx: number) => {
      if (images.length <= 1) return;
      const wrapped = (idx + images.length) % images.length;
      setActiveIndex(wrapped);
      resetZoom();
    },
    [images.length, resetZoom]
  );

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1)));
      resetZoom();
    }
  }, [isOpen, initialIndex, images.length, resetZoom]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        goToIndex(safeIndex - 1);
      } else if (e.key === 'ArrowRight') {
        goToIndex(safeIndex + 1);
      } else if (e.key === '+' || e.key === '=') {
        applyScale(scale + 0.5);
      } else if (e.key === '-' || e.key === '_') {
        applyScale(scale - 0.5);
      } else if (e.key === '0') {
        resetZoom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    const viewportEl = viewportRef.current;
    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      applyScale(scale + delta);
    };
    viewportEl?.addEventListener('wheel', handleNativeWheel, { passive: false });

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      viewportEl?.removeEventListener('wheel', handleNativeWheel);
    };
  }, [isOpen, onClose, goToIndex, safeIndex, applyScale, scale, resetZoom]);

  if (!isOpen || !currentImage) return null;

  const displaySrc = failedSrcs[currentImage.src] ? FALLBACK_ART_DATA_URI : currentImage.src || FALLBACK_ART_DATA_URI;
  const zoomPercent = Math.round(scale * 100);

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (scale > 1.1) {
      resetZoom();
    } else {
      const rect = viewportRef.current?.getBoundingClientRect();
      const targetScale = 2.5;
      if (rect) {
        const offsetX = (rect.width / 2 - (e.clientX - rect.left)) * 0.9;
        const offsetY = (rect.height / 2 - (e.clientY - rect.top)) * 0.9;
        setScale(targetScale);
        setPan(clampPan(offsetX, offsetY, targetScale));
      } else {
        applyScale(targetScale);
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current || scale <= 1) return;
    const dx = e.clientX - dragOriginRef.current.pointerX;
    const dy = e.clientY - dragOriginRef.current.pointerY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragOriginRef.current.moved = true;
    }
    setPan(clampPan(dragOriginRef.current.panX + dx, dragOriginRef.current.panY + dy, scale));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Pointer capture may already be released
      }
      dragOriginRef.current = null;
      setIsDragging(false);
    }
  };

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (dragOriginRef.current?.moved) return;
    if (scale <= 1) {
      const rect = viewportRef.current?.getBoundingClientRect();
      const targetScale = 2;
      if (rect) {
        const offsetX = (rect.width / 2 - (e.clientX - rect.left)) * 0.7;
        const offsetY = (rect.height / 2 - (e.clientY - rect.top)) * 0.7;
        setScale(targetScale);
        setPan(clampPan(offsetX, offsetY, targetScale));
      } else {
        applyScale(targetScale);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || currentImage.alt}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[100] bg-[#14110F]/95 backdrop-blur-md text-[#FAF8F5] flex flex-col select-none"
    >
      {/* Top Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-white/10"
      >
        <div className="min-w-0">
          {title && <h2 className="font-serif text-base sm:text-lg text-[#FAF8F5] truncate">{title}</h2>}
          <p className="text-xs text-[#D6CFC5] truncate">
            {[
              subtitle,
              currentImage.caption,
              images.length > 1 ? `${safeIndex + 1} / ${images.length}` : null,
            ]
              .filter(Boolean)
              .join(' · ') || currentImage.alt}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => applyScale(scale - 0.5)}
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
            title="Zoom out (-)"
            className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 disabled:hover:bg-white/5 flex items-center justify-center transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span className="min-w-[3.25rem] text-center text-xs font-mono tabular-nums text-[#E6DFD5]">
            {zoomPercent}%
          </span>

          <button
            type="button"
            onClick={() => applyScale(scale + 0.5)}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            title="Zoom in (+)"
            className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 disabled:hover:bg-white/5 flex items-center justify-center transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={resetZoom}
            disabled={scale === 1 && pan.x === 0 && pan.y === 0}
            aria-label="Reset zoom"
            title="Reset zoom (0)"
            className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 disabled:hover:bg-white/5 flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image zoom"
            title="Close (Esc)"
            className="ml-1 w-10 h-10 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Zoom Viewport */}
      <div
        ref={viewportRef}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
        onDoubleClick={handleDoubleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex-1 overflow-hidden flex items-center justify-center p-4 sm:p-8 touch-none ${
          scale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goToIndex(safeIndex - 1);
            }}
            aria-label="Previous image"
            className="absolute left-3 sm:left-6 z-20 w-11 h-11 rounded-full bg-black/55 border border-white/20 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div
          onClick={handleImageClick}
          className="relative max-w-full max-h-full flex items-center justify-center"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
            transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)',
            willChange: 'transform',
          }}
        >
          <img
            src={displaySrc}
            alt={currentImage.alt}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setFailedSrcs((prev) => ({ ...prev, [currentImage.src]: true }))}
            className="max-h-[calc(100vh-11rem)] max-w-[90vw] object-contain rounded-lg shadow-2xl"
          />
        </div>

        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goToIndex(safeIndex + 1);
            }}
            aria-label="Next image"
            className="absolute right-3 sm:right-6 z-20 w-11 h-11 rounded-full bg-black/55 border border-white/20 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip & Controls Hint */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-4 sm:px-6 py-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3"
      >
        {images.length > 1 ? (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-0.5">
            {images.map((img, idx) => (
              <button
                key={`${img.src}-${idx}`}
                type="button"
                onClick={() => goToIndex(idx)}
                aria-label={`View image ${idx + 1}${img.caption ? `: ${img.caption}` : ''}`}
                className={`w-12 h-14 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
                  idx === safeIndex
                    ? 'border-[var(--aa-gold)] opacity-100'
                    : 'border-transparent opacity-55 hover:opacity-90'
                }`}
              >
                <img
                  src={failedSrcs[img.src] ? FALLBACK_ART_DATA_URI : img.src}
                  alt={img.alt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs text-[#D6CFC5] truncate">{currentImage.caption || currentImage.alt}</span>
        )}

        <p className="text-[11px] text-[#A8A29E] shrink-0">
          {scale > 1
            ? 'Drag to pan · Scroll or +/- to adjust · Double-click to reset'
            : 'Click, double-click, or scroll to zoom in'}
        </p>
      </div>
    </div>
  );
}
