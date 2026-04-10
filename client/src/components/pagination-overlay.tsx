import { useEffect, useState, RefObject } from 'react';

export const A4_PAGE_HEIGHT_PX = 1009;
export const A4_MARGIN_PX = 57; // 1.5cm = 57px przy 96 DPI

export function useContentPagination(containerRef: RefObject<HTMLElement>) {
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;

    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;

    const updateHeight = (element: Element) => {
      setContentHeight(element.scrollHeight);
      
      const images = element.querySelectorAll('img');
      images.forEach((img) => {
        if (!img.complete) {
          img.addEventListener('load', () => {
            setContentHeight(element.scrollHeight);
          }, { once: true });
        }
      });
    };

    const observeContentElement = (contentElement: Element) => {
      resizeObserver = new ResizeObserver(() => {
        updateHeight(contentElement);
      });
      resizeObserver.observe(contentElement);
      updateHeight(contentElement);
    };

    const contentElement = containerRef.current.querySelector('.ck-content, .contract-content');
    
    if (contentElement) {
      observeContentElement(contentElement);
    } else {
      mutationObserver = new MutationObserver((mutations) => {
        const foundElement = containerRef.current?.querySelector('.ck-content, .contract-content');
        if (foundElement) {
          observeContentElement(foundElement);
          mutationObserver?.disconnect();
        }
      });
      
      mutationObserver.observe(containerRef.current, {
        childList: true,
        subtree: true,
      });
    }

    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [containerRef]);

  return contentHeight;
}

export function PageBreakOverlay({ contentHeight, showMargins = false }: { contentHeight: number; showMargins?: boolean }) {
  if (contentHeight === 0) return null;

  const pageCount = Math.ceil(contentHeight / A4_PAGE_HEIGHT_PX);
  const breakPositions = Array.from({ length: pageCount - 1 }, (_, i) => (i + 1) * A4_PAGE_HEIGHT_PX);

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: contentHeight,
        pointerEvents: 'none',
        zIndex: 10,
      }}
    >
      {/* Margin guidelines - top/bottom/left/right */}
      {showMargins && (
        <>
          {/* Top margin */}
          <div
            style={{
              position: 'absolute',
              top: `${A4_MARGIN_PX}px`,
              left: 0,
              right: 0,
              height: '1px',
              background: 'rgba(100, 100, 100, 0.3)',
              borderTop: '1px dashed rgba(100, 100, 100, 0.5)',
            }}
          />
          {/* Bottom margin for each page */}
          {Array.from({ length: pageCount }, (_, i) => (
            <div
              key={`bottom-${i}`}
              style={{
                position: 'absolute',
                top: `${(i + 1) * A4_PAGE_HEIGHT_PX - A4_MARGIN_PX}px`,
                left: 0,
                right: 0,
                height: '1px',
                background: 'rgba(100, 100, 100, 0.3)',
                borderTop: '1px dashed rgba(100, 100, 100, 0.5)',
              }}
            />
          ))}
          {/* Left margin */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${A4_MARGIN_PX}px`,
              width: '1px',
              background: 'rgba(100, 100, 100, 0.3)',
              borderLeft: '1px dashed rgba(100, 100, 100, 0.5)',
            }}
          />
          {/* Right margin */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              right: `${A4_MARGIN_PX}px`,
              width: '1px',
              background: 'rgba(100, 100, 100, 0.3)',
              borderRight: '1px dashed rgba(100, 100, 100, 0.5)',
            }}
          />
        </>
      )}
      
      {/* Page break lines */}
      {breakPositions.map((position, index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            top: `${position}px`,
            left: 0,
            right: 0,
            height: '2px',
            background: 'linear-gradient(to right, #ff6b6b 0%, #ff6b6b 10px, transparent 10px, transparent 20px)',
            backgroundSize: '20px 2px',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '-12px',
              right: '10px',
              fontSize: '11px',
              fontWeight: 600,
              color: '#ff6b6b',
              background: 'white',
              padding: '2px 6px',
              borderRadius: '3px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            }}
          >
            Koniec strony {index + 1}
          </div>
        </div>
      ))}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          right: '10px',
          fontSize: '11px',
          fontWeight: 600,
          color: '#666',
          background: 'white',
          padding: '2px 6px',
          borderRadius: '3px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        }}
      >
        Strona {pageCount}
      </div>
    </div>
  );
}
