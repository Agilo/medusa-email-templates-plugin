import { Alert, clx, Label, Select, Skeleton, Text } from '@medusajs/ui';
import { useEffect, useRef, useState } from 'react';

import { useEmailDesignPreview } from '../../hooks/use-email-design-configuration';
import { useDebouncedValue } from '../../hooks/use-debounced-value';
import { useElementWidth } from '../../hooks/use-element-size';
import { getApiErrorMessage } from '../../lib/api-error';
import type { EmailDesignConfiguration } from '../../lib/types';
import { PREVIEW_TEMPLATES } from './design-utils';

type Viewport = 'desktop' | 'mobile';

/**
 * Real viewport widths. The email is laid out at this width and the whole
 * frame is zoomed out to fit, so narrow screens show a smaller desktop email
 * rather than a reflowed one.
 */
export const PREVIEW_FRAME_WIDTH: Record<Viewport, number> = {
  desktop: 800,
  mobile: 375,
};

const DEFAULT_FRAME_HEIGHT = 640;

export const previewScale = (available: number, frameWidth: number): number =>
  available > 0
    ? Math.min(1, Math.floor((available / frameWidth) * 100) / 100)
    : 1;

type DesignPreviewProps = {
  draft: EmailDesignConfiguration;
  className?: string;
  style?: React.CSSProperties;
};

const DesignPreview = ({ draft, className, style }: DesignPreviewProps) => {
  const [templateKey, setTemplateKey] = useState<string>(
    PREVIEW_TEMPLATES[0].key,
  );
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [setArea, available] = useElementWidth<HTMLDivElement>();
  const [frameHeight, setFrameHeight] = useState(DEFAULT_FRAME_HEIGHT);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const debouncedDraft = useDebouncedValue(draft);
  const preview = useEmailDesignPreview(templateKey, debouncedDraft);
  const html = preview.data?.preview.html ?? '';

  const frameWidth = PREVIEW_FRAME_WIDTH[viewport];
  const scale = previewScale(available, frameWidth);
  const percent = Math.round(scale * 100);

  // Size the frame to the email, so the card scrolls instead of the frame.
  const fitToContent = () => {
    // The body, not the document: the document is never shorter than the
    // frame, so it could grow the frame but never shrink it.
    const body = iframeRef.current?.contentDocument?.body;
    const height = body
      ? Math.ceil(
          body.scrollHeight +
            parseFloat(getComputedStyle(body).marginTop || '0') +
            parseFloat(getComputedStyle(body).marginBottom || '0'),
        )
      : 0;

    if (height) {
      setFrameHeight(height);
    }
  };

  // A width change reflows the same document without reloading it.
  useEffect(() => {
    const frame = requestAnimationFrame(fitToContent);

    return () => cancelAnimationFrame(frame);
  }, [viewport]);

  return (
    <section
      aria-label="Live preview"
      className={clx('flex min-w-0 flex-col overflow-hidden', className)}
      style={style}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-x-2">
          <Label
            size="small"
            weight="plus"
            htmlFor="email-design-preview-template"
          >
            Preview
          </Label>
          <Select value={templateKey} onValueChange={setTemplateKey}>
            <Select.Trigger
              id="email-design-preview-template"
              style={{ width: 176 }}
            >
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {PREVIEW_TEMPLATES.map((template) => (
                <Select.Item key={template.key} value={template.key}>
                  {template.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
        <div className="flex items-center gap-x-3">
          <Text
            size="xsmall"
            leading="compact"
            weight="plus"
            aria-live="polite"
            title={`Shown at ${percent}% of a ${frameWidth}px ${viewport === 'mobile' ? 'phone' : 'desktop'} viewport`}
            className="text-ui-fg-subtle tabular-nums"
          >
            {percent}%
          </Text>
          <div
            role="tablist"
            aria-label="Preview width"
            className="flex items-center gap-x-1"
          >
            {(['desktop', 'mobile'] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={viewport === option}
                onClick={() => setViewport(option)}
                className={clx(
                  'txt-compact-small-plus rounded-full px-3 py-1 outline-none focus-visible:shadow-borders-focus',
                  viewport === option
                    ? 'bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest'
                    : 'text-ui-fg-subtle hover:bg-ui-bg-base-hover',
                )}
              >
                {option === 'desktop' ? 'Desktop' : 'Mobile'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={setArea}
        className="bg-ui-bg-subtle min-h-0 flex-1 overflow-auto border-t p-4"
      >
        {preview.isError && !html && (
          <Alert variant="error">{getApiErrorMessage(preview.error)}</Alert>
        )}
        {!html && !preview.isError && (
          <Skeleton
            className="w-full"
            style={{ height: DEFAULT_FRAME_HEIGHT }}
          />
        )}
        {html && (
          <div className="mx-auto" style={{ width: frameWidth, zoom: scale }}>
            <iframe
              ref={iframeRef}
              title={`${PREVIEW_TEMPLATES.find((it) => it.key === templateKey)?.label ?? templateKey} email preview`}
              srcDoc={html}
              // Same origin only so the frame can be measured; scripts stay off.
              sandbox="allow-same-origin"
              onLoad={fitToContent}
              className="bg-ui-bg-base shadow-elevation-card-rest block rounded-lg"
              style={{ width: frameWidth, height: frameHeight, border: 0 }}
            />
          </div>
        )}
      </div>
    </section>
  );
};

export default DesignPreview;
