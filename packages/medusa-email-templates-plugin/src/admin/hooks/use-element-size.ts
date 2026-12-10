import { useEffect, useState } from 'react';

const XL_QUERY = '(min-width: 1280px)';

/** Live content width of an element, 0 until measured. */
export const useElementWidth = <T extends HTMLElement>() => {
  const [element, setElement] = useState<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width));
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [element]);

  return [setElement, width] as const;
};

/**
 * The height that makes an element end at the bottom of the window, on wide
 * screens only; undefined below `xl`, where the page scrolls instead.
 */
export const useFillHeight = <T extends HTMLElement>(gap = 8) => {
  const [element, setElement] = useState<T | null>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const measure = () => {
      if (!element || !window.matchMedia?.(XL_QUERY).matches) {
        setHeight(undefined);
        return;
      }

      const top = element.getBoundingClientRect().top;
      setHeight(Math.max(480, Math.floor(window.innerHeight - top - gap)));
    };
    // Measured after layout, once the header above has its final height.
    const frame = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
    };
  }, [element, gap]);

  return [setElement, height] as const;
};
