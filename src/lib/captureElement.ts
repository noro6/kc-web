import html2canvas from 'html2canvas';

/** html2canvas 1.x が解釈できない CSS Color 4 の色関数（入れ子 1 段まで） */
const UNSUPPORTED_COLOR = /(?:color-mix|oklch|oklab|lch|lab|color)\((?:[^()]|\([^()]*\))*\)/g;

const COLOR_PROPERTIES = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'box-shadow',
  'text-shadow',
  'text-decoration-color',
  '-webkit-text-stroke-color',
];

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const CAPTURE_ID_ATTR = 'data-kc-capture-id';
const CAPTURING_ATTR = 'data-kc-capturing';
const TYPOGRAPHY_PROPERTIES = ['font-size', 'font-weight', 'line-height'] as const;

type TypographySnapshot = Map<string, readonly [string, string, string]>;

export interface ImageBoxInput {
  rectWidth: number;
  rectHeight: number;
  naturalWidth: number;
  naturalHeight: number;
  objectFit: string;
  objectPosition: string;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  borderTop?: number;
  borderRight?: number;
  borderBottom?: number;
  borderLeft?: number;
}

export interface ComputedImageBox {
  width: number;
  height: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
}

function parseObjectPositionAxis(token: string | undefined, extra: number): number {
  if (extra <= 0) return 0;
  if (!token || token === 'center') return extra / 2;
  if (token === 'left' || token === 'top') return 0;
  if (token === 'right' || token === 'bottom') return extra;
  if (token.endsWith('%')) {
    const pct = Number.parseFloat(token);
    if (Number.isFinite(pct)) return Math.min(extra, Math.max(0, extra * (pct / 100)));
  }
  if (token.endsWith('px')) {
    const px = Number.parseFloat(token);
    if (Number.isFinite(px)) return Math.min(extra, Math.max(0, px));
  }
  return extra / 2;
}

/** html2canvas が object-fit を無視して画像を伸縮させるのを防ぐため、表示ボックスと余白を算出する */
export function computeImageCaptureBox(input: ImageBoxInput): ComputedImageBox | null {
  const { rectWidth, rectHeight, naturalWidth, naturalHeight, objectFit, objectPosition } = input;
  if (rectWidth <= 0 || rectHeight <= 0 || naturalWidth <= 0 || naturalHeight <= 0) {
    return null;
  }

  const paddingTop = input.paddingTop ?? 0;
  const paddingRight = input.paddingRight ?? 0;
  const paddingBottom = input.paddingBottom ?? 0;
  const paddingLeft = input.paddingLeft ?? 0;
  const borderTop = input.borderTop ?? 0;
  const borderRight = input.borderRight ?? 0;
  const borderBottom = input.borderBottom ?? 0;
  const borderLeft = input.borderLeft ?? 0;

  const contentW = Math.max(0, rectWidth - borderLeft - borderRight - paddingLeft - paddingRight);
  const contentH = Math.max(0, rectHeight - borderTop - borderBottom - paddingTop - paddingBottom);

  if ((objectFit === 'contain' || objectFit === 'scale-down') && contentW > 0 && contentH > 0) {
    const rawScale = Math.min(contentW / naturalWidth, contentH / naturalHeight);
    const scale = objectFit === 'scale-down' ? Math.min(1, rawScale) : rawScale;
    const drawW = naturalWidth * scale;
    const drawH = naturalHeight * scale;
    const extraW = Math.max(0, contentW - drawW);
    const extraH = Math.max(0, contentH - drawH);
    const parts = objectPosition.trim().split(/\s+/).filter(Boolean);
    const offsetX = parseObjectPositionAxis(parts[0], extraW);
    const offsetY = parseObjectPositionAxis(parts[1] ?? parts[0], extraH);

    return {
      width: rectWidth,
      height: rectHeight,
      paddingTop: paddingTop + offsetY,
      paddingRight: paddingRight + (extraW - offsetX),
      paddingBottom: paddingBottom + (extraH - offsetY),
      paddingLeft: paddingLeft + offsetX,
    };
  }

  return {
    width: rectWidth,
    height: rectHeight,
    paddingTop,
    paddingRight,
    paddingBottom,
    paddingLeft,
  };
}

/** 値に含まれる未対応の色関数だけを置き換える */
export function replaceUnsupportedColors(value: string, toRgb: (color: string) => string): string {
  return value.replace(UNSUPPORTED_COLOR, (color) => toRgb(color));
}

function createColorConverter(): (color: string) => string {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const cache = new Map<string, string>();

  return (color) => {
    const cached = cache.get(color);
    if (cached) return cached;
    if (!context) return 'transparent';
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = 'transparent';
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    const rgb = `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000) / 1000})`;
    cache.set(color, rgb);
    return rgb;
  };
}

function inlineSupportedColors(clonedDocument: Document, clonedElement: HTMLElement): void {
  const view = clonedDocument.defaultView;
  if (!view) return;

  const toRgb = createColorConverter();
  const targets = [
    clonedDocument.documentElement,
    clonedDocument.body,
    clonedElement,
    ...Array.from(clonedElement.querySelectorAll<HTMLElement | SVGElement>('*')),
  ];

  for (let i = 0; i < targets.length; i += 1) {
    const element = targets[i];
    // transition が残っていると、色を書き換えても算出値が元の oklch のままになる
    element.style.transition = 'none';
    element.style.animation = 'none';
    const computed = view.getComputedStyle(element);
    const replaced: [string, string][] = [];
    for (let j = 0; j < COLOR_PROPERTIES.length; j += 1) {
      const value = computed.getPropertyValue(COLOR_PROPERTIES[j]);
      const next = replaceUnsupportedColors(value, toRgb);
      if (next !== value) replaced.push([COLOR_PROPERTIES[j], next]);
    }
    if (element.namespaceURI === SVG_NAMESPACE) {
      // SVG は単体の画像として描画され CSS クラスや currentColor が失われるため、常に埋め込む
      replaced.push(
        ['fill', replaceUnsupportedColors(computed.getPropertyValue('fill'), toRgb)],
        ['stroke', replaceUnsupportedColors(computed.getPropertyValue('stroke'), toRgb)],
      );
    }
    replaced.forEach(([property, value]) => element.style.setProperty(property, value));
  }
}

type DomLayoutSnapshot = {
  typography: TypographySnapshot;
  images: Map<string, ComputedImageBox>;
  marked: HTMLElement[];
};

function parsePx(value: string): number {
  const num = Number.parseFloat(value);
  return Number.isFinite(num) ? num : 0;
}

function snapshotDomLayout(root: HTMLElement): DomLayoutSnapshot {
  const typography: TypographySnapshot = new Map();
  const images = new Map<string, ComputedImageBox>();
  const marked: HTMLElement[] = [];
  const view = root.ownerDocument.defaultView;
  if (!view) return { typography, images, marked };

  const candidates = [root, ...Array.from(root.querySelectorAll('*'))];
  let seq = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    const node = candidates[i];
    if (!(node instanceof HTMLElement)) continue;
    const computed = view.getComputedStyle(node);
    const id = String(seq);
    seq += 1;
    node.setAttribute(CAPTURE_ID_ATTR, id);
    marked.push(node);
    typography.set(id, [
      computed.getPropertyValue(TYPOGRAPHY_PROPERTIES[0]),
      computed.getPropertyValue(TYPOGRAPHY_PROPERTIES[1]),
      computed.getPropertyValue(TYPOGRAPHY_PROPERTIES[2]),
    ]);
    if (node instanceof HTMLImageElement) {
      const rect = node.getBoundingClientRect();
      const box = computeImageCaptureBox({
        rectWidth: rect.width,
        rectHeight: rect.height,
        naturalWidth: node.naturalWidth,
        naturalHeight: node.naturalHeight,
        objectFit: computed.getPropertyValue('object-fit').trim(),
        objectPosition: computed.getPropertyValue('object-position').trim(),
        paddingTop: parsePx(computed.getPropertyValue('padding-top')),
        paddingRight: parsePx(computed.getPropertyValue('padding-right')),
        paddingBottom: parsePx(computed.getPropertyValue('padding-bottom')),
        paddingLeft: parsePx(computed.getPropertyValue('padding-left')),
        borderTop: parsePx(computed.getPropertyValue('border-top-width')),
        borderRight: parsePx(computed.getPropertyValue('border-right-width')),
        borderBottom: parsePx(computed.getPropertyValue('border-bottom-width')),
        borderLeft: parsePx(computed.getPropertyValue('border-left-width')),
      });
      if (box) images.set(id, box);
    }
  }
  return { typography, images, marked };
}

function applyDomLayoutSnapshot(clonedElement: HTMLElement, layout: DomLayoutSnapshot): void {
  const targets = [clonedElement, ...Array.from(clonedElement.querySelectorAll<HTMLElement>(`[${CAPTURE_ID_ATTR}]`))];
  for (let i = 0; i < targets.length; i += 1) {
    const el = targets[i];
    const id = el.getAttribute(CAPTURE_ID_ATTR);
    if (id === null) continue;
    const values = layout.typography.get(id);
    if (values) {
      for (let j = 0; j < TYPOGRAPHY_PROPERTIES.length; j += 1) {
        if (values[j]) el.style.setProperty(TYPOGRAPHY_PROPERTIES[j], values[j]);
      }
    }
    const imageBox = layout.images.get(id);
    if (imageBox) {
      el.style.setProperty('box-sizing', 'border-box');
      el.style.setProperty('width', `${imageBox.width}px`);
      el.style.setProperty('height', `${imageBox.height}px`);
      el.style.setProperty('min-width', `${imageBox.width}px`);
      el.style.setProperty('min-height', `${imageBox.height}px`);
      el.style.setProperty('max-width', 'none');
      el.style.setProperty('max-height', 'none');
      el.style.setProperty('padding-top', `${imageBox.paddingTop}px`);
      el.style.setProperty('padding-right', `${imageBox.paddingRight}px`);
      el.style.setProperty('padding-bottom', `${imageBox.paddingBottom}px`);
      el.style.setProperty('padding-left', `${imageBox.paddingLeft}px`);
    }
    el.removeAttribute(CAPTURE_ID_ATTR);
  }
}

export interface CaptureOptions {
  scale?: number;
  scrollX?: number;
  scrollY?: number;
}

/** 要素を画像化する（Tailwind CSS v4 / oklch ベースのテーマに対応） */
export async function captureElement(
  element: HTMLElement,
  options: CaptureOptions = {},
): Promise<HTMLCanvasElement> {
  // html2canvas は body 直下に置いた img で文字の基準線を測る。
  // Tailwind の初期スタイル（img { display: block }）のままだと文字が下へずれるため、撮影中だけ戻す
  const baselineStyle = document.createElement('style');
  baselineStyle.textContent = 'body > div > img { display: inline; }';
  document.head.appendChild(baselineStyle);
  const layout = snapshotDomLayout(element);
  const view = element.ownerDocument.defaultView;
  const rawBackground = view ? view.getComputedStyle(element).getPropertyValue('background-color').trim() : '';
  const resolvedBackground = rawBackground
    ? replaceUnsupportedColors(rawBackground, createColorConverter())
    : '';
  const backgroundColor = !resolvedBackground
    || resolvedBackground === 'transparent'
    || resolvedBackground === 'rgba(0, 0, 0, 0)'
    ? null
    : resolvedBackground;
  try {
    return await html2canvas(element, {
      scale: options.scale ?? 2,
      useCORS: true,
      backgroundColor,
      ...(options.scrollX !== undefined ? { scrollX: options.scrollX } : {}),
      ...(options.scrollY !== undefined ? { scrollY: options.scrollY } : {}),
      onclone: (clonedDocument, clonedElement) => {
        // 先に撮影用属性を付与し、直後の getComputedStyle に [data-kc-capturing='true'] のスタイルを反映させる
        clonedElement.setAttribute(CAPTURING_ATTR, 'true');
        applyDomLayoutSnapshot(clonedElement, layout);
        inlineSupportedColors(clonedDocument, clonedElement);
      },
    });
  } finally {
    for (let i = 0; i < layout.marked.length; i += 1) {
      layout.marked[i].removeAttribute(CAPTURE_ID_ATTR);
    }
    baselineStyle.remove();
  }
}
