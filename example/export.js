/**
 * The files the page gives to the user.
 */

// Quicksand, the default font of the texts (lib/draw/TextRenderer.js)
import fontCSS from '../assets/quicksand-font/quicksand.css?raw';

// the files of the font are beside its style sheet
const FONT_URL = new URL('../assets/quicksand-font/quicksand.css', import.meta.url);

const MARGIN = 10;

// sharp on a high density screen, within the size a browser can draw
const PNG_SCALE = 2,
      PNG_MAX_SIZE = 8000;

let fontStyle;

/**
 * An SVG that looks the same outside of the page: with its font, and a margin.
 *
 * @param {string} svg from modeler.saveSVG()
 *
 * @return {Promise<string>}
 */
export async function toStandaloneSVG(svg) {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml'),
        root = document.documentElement,
        [ x, y, width, height ] = root.getAttribute('viewBox').split(' ').map(Number);

  if (!width || !height) {
    throw new Error('the view is empty');
  }

  root.setAttribute('viewBox', [ x - MARGIN, y - MARGIN, width + 2 * MARGIN, height + 2 * MARGIN ].join(' '));
  root.setAttribute('width', width + 2 * MARGIN);
  root.setAttribute('height', height + 2 * MARGIN);

  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');

  style.textContent = await getFontStyle();
  root.prepend(style);

  return new XMLSerializer().serializeToString(document);
}

/**
 * @param {string} svg from toStandaloneSVG
 *
 * @return {Promise<Blob>} a PNG on a white background
 */
export async function toPNG(svg) {
  const url = URL.createObjectURL(new Blob([ svg ], { type: 'image/svg+xml' }));

  try {
    const image = new Image();

    image.src = url;
    await image.decode();

    const scale = Math.min(PNG_SCALE, PNG_MAX_SIZE / Math.max(image.width, image.height)),
          canvas = document.createElement('canvas'),
          context = canvas.getContext('2d');

    canvas.width = Math.ceil(image.width * scale);
    canvas.height = Math.ceil(image.height * scale);

    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('no image')), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * @param {Blob} blob
 * @param {string} name of the model or of the view
 * @param {string} extension
 */
export function download(blob, name, extension) {
  const link = document.createElement('a'),
        url = URL.createObjectURL(blob);

  link.href = url;
  link.download = (name || 'model').replace(/[\\/:*?"<>|]/g, '-') + '.' + extension;
  link.click();

  // once the browser has started the download
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// an image cannot load another file: the font files are written in it
async function getFontStyle() {
  if (!fontStyle) {
    let css = fontCSS;

    for (const [ , file ] of fontCSS.matchAll(/url\(([^)]+)\)/g)) {
      const response = await load(new URL(file, FONT_URL));

      css = css.replace(file, await toDataURL(await response.blob()));
    }

    fontStyle = css;
  }

  return fontStyle;
}

async function load(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(url + ': ' + response.status);
  }

  return response;
}

function toDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
