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

function snapshotTypography(root: HTMLElement): { snapshot: TypographySnapshot; marked: HTMLElement[] } {
  const snapshot: TypographySnapshot = new Map();
  const marked: HTMLElement[] = [];
  const view = root.ownerDocument.defaultView;
  if (!view) return { snapshot, marked };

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
    snapshot.set(id, [
      computed.getPropertyValue(TYPOGRAPHY_PROPERTIES[0]),
      computed.getPropertyValue(TYPOGRAPHY_PROPERTIES[1]),
      computed.getPropertyValue(TYPOGRAPHY_PROPERTIES[2]),
    ]);
  }
  return { snapshot, marked };
}

function applyTypographySnapshot(clonedElement: HTMLElement, snapshot: TypographySnapshot): void {
  const targets = [clonedElement, ...Array.from(clonedElement.querySelectorAll<HTMLElement>(`[${CAPTURE_ID_ATTR}]`))];
  for (let i = 0; i < targets.length; i += 1) {
    const el = targets[i];
    const id = el.getAttribute(CAPTURE_ID_ATTR);
    if (id === null) continue;
    const values = snapshot.get(id);
    if (values) {
      for (let j = 0; j < TYPOGRAPHY_PROPERTIES.length; j += 1) {
        if (values[j]) el.style.setProperty(TYPOGRAPHY_PROPERTIES[j], values[j]);
      }
    }
    el.removeAttribute(CAPTURE_ID_ATTR);
  }
}

/** 要素を画像化する（Tailwind CSS v4 / oklch ベースのテーマに対応） */
export async function captureElement(element: HTMLElement): Promise<HTMLCanvasElement> {
  // html2canvas は body 直下に置いた img で文字の基準線を測る。
  // Tailwind の初期スタイル（img { display: block }）のままだと文字が下へずれるため、撮影中だけ戻す
  const baselineStyle = document.createElement('style');
  baselineStyle.textContent = 'body > div > img { display: inline; }';
  document.head.appendChild(baselineStyle);
  const { snapshot, marked } = snapshotTypography(element);
  try {
    return await html2canvas(element, {
      scale: 1,
      onclone: (clonedDocument, clonedElement) => {
        // 先に撮影用属性を付与し、直後の getComputedStyle に [data-kc-capturing='true'] のスタイルを反映させる
        clonedElement.setAttribute(CAPTURING_ATTR, 'true');
        applyTypographySnapshot(clonedElement, snapshot);
        inlineSupportedColors(clonedDocument, clonedElement);
      },
    });
  } finally {
    for (let i = 0; i < marked.length; i += 1) {
      marked[i].removeAttribute(CAPTURE_ID_ATTR);
    }
    baselineStyle.remove();
  }
}
