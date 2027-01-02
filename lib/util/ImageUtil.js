/**
 * The images of a model (am:images): each one is an SVG document, saved as text. A PNG or JPEG
 * image is reduced and put as it is in an SVG document.
 *
 * An SVG file can hold scripts and links to other sites. They are removed from a loaded file, and
 * an image is always drawn with getImageUrl, in an <image>: the browser runs no script and loads no
 * other file there, whatever the content of an XML file written by another tool.
 */

var SVG_NS = 'http://www.w3.org/2000/svg',
    XLINK_NS = 'http://www.w3.org/1999/xlink';

// what a file input accepts
export var IMAGE_TYPES = [ 'image/svg+xml', 'image/png', 'image/jpeg' ];

// the longest side of a PNG or JPEG image, in pixels
var MAX_PIXELS = 256;

// an image is a part of the XML file, that is saved as a whole
var MAX_LENGTH = 300000;

var JPEG_QUALITY = 0.85;

// pixels
var UNITS = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };

var REMOVED_TAGS = [
  'script', 'foreignObject', 'animate', 'animateMotion', 'animateTransform', 'set', 'handler', 'listener', 'metadata'
];

/**
 * @param {ModdleElement} model
 *
 * @return {Array<ModdleElement>}
 */
export function getImages(model) {
  return model.images && model.images.image || [];
}

/**
 * The folders of the library, at all the levels. The `folderRef` of an image or of a folder is the
 * folder that holds it, nothing at the root.
 *
 * @param {ModdleElement} model
 *
 * @return {Array<ModdleElement>}
 */
export function getImageFolders(model) {
  return model.images && model.images.folder || [];
}

/**
 * @param {ModdleElement} [folder]
 *
 * @return {Array<ModdleElement>} the folders that lead to this one, and this one; empty for the root
 */
export function getFolderPath(folder) {
  var path = [];

  // a file written by another tool can have folders that hold each other
  while (folder && !path.includes(folder)) {
    path.unshift(folder);
    folder = folder.folderRef;
  }

  return path;
}

/**
 * @param {ModdleElement} object an image or a folder
 * @param {ModdleElement} [folder] nothing for the root
 *
 * @return {boolean} false in the folder that already holds it, and for a folder in itself
 */
export function canMoveToFolder(object, folder) {
  return (object.folderRef || null) !== (folder || null) && !getFolderPath(folder).includes(object);
}

/**
 * @param {ModdleElement} model
 * @param {string} content
 *
 * @return {ModdleElement|undefined}
 */
export function findImage(model, content) {
  return getImages(model).find(function(image) {
    return image.content === content;
  });
}

/**
 * The address of an image, for an <image> or an <img>.
 *
 * @param {ModdleElement} image
 *
 * @return {string}
 */
export function getImageUrl(image) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(image.content || '');
}

// the content of an image does not change
var ratios = new WeakMap();

/**
 * @param {ModdleElement} image
 *
 * @return {number} width / height; 1 for an image that cannot be read
 */
export function getImageRatio(image) {
  if (!ratios.has(image)) {
    var root = parseSVG(image.content || ''),
        size = root && getSize(root);

    ratios.set(image, size ? size.width / size.height : 1);
  }

  return ratios.get(image);
}

/**
 * Read a file given by the user.
 *
 * @param {File} file SVG, PNG or JPEG
 *
 * @return {Promise<{ name: string, content: string }>} for modeling.addImage; an error has a `code`:
 * 'type' (not one of these files), 'content' (cannot be read) or 'size' (too large)
 */
export async function readImageFile(file) {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw createError('type');
  }

  var content = file.type === 'image/svg+xml' ? cleanSVG(await file.text()) : await toSVG(file);

  if (content.length > MAX_LENGTH) {
    throw createError('size');
  }

  return {
    name: file.name.replace(/\.[^.]*$/, '').trim() || 'Image',
    content: content
  };
}

/**
 * An SVG document without scripts, links to other files nor data of the drawing tools, and with a size.
 *
 * @param {string} text
 *
 * @return {string}
 */
export function cleanSVG(text) {
  var root = parseSVG(text),
      size = root && getSize(root);

  if (!size) {
    throw createError('content');
  }

  clean(root);

  if (!root.hasAttribute('viewBox')) {
    root.setAttribute('viewBox', [ 0, 0, size.width, size.height ].join(' '));
  }

  root.setAttribute('width', size.width);
  root.setAttribute('height', size.height);

  // without the prolog, the document type nor the style sheets around the root. An XML file has \n line ends
  return new XMLSerializer().serializeToString(root).replace(/\r\n?/g, '\n').trim();
}

// helpers //////////////////////

function parseSVG(text) {
  var document = new DOMParser().parseFromString(text, 'image/svg+xml'),
      root = document.documentElement;

  return root && root.namespaceURI === SVG_NS && root.localName === 'svg' &&
    !document.getElementsByTagName('parsererror').length ? root : null;
}

// in pixels, from the width and the height, or from the viewBox
function getSize(root) {
  var width = toPixels(root.getAttribute('width')),
      height = toPixels(root.getAttribute('height')),
      viewBox = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);

  if (width > 0 && height > 0) {
    return { width: width, height: height };
  }

  return viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0 ? { width: viewBox[2], height: viewBox[3] } : null;
}

function toPixels(length) {
  var match = /^\s*(\d*\.?\d+(?:e[+-]?\d+)?)\s*([a-z]*)\s*$/i.exec(length || ''),
      unit = match && UNITS[match[2].toLowerCase()];

  return unit ? Math.round(match[1] * unit * 100) / 100 : undefined;
}

function clean(element) {
  Array.from(element.attributes).forEach(function(attribute) {
    if (!isSafeAttribute(attribute)) {
      element.removeAttributeNode(attribute);
    }
  });

  Array.from(element.childNodes).forEach(function(node) {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE || node.namespaceURI !== SVG_NS || REMOVED_TAGS.includes(node.localName) ||
        (node.localName === 'style' && !isSafeStyle(node.textContent))) {
      return node.remove();
    }

    clean(node);
  });
}

function isSafeAttribute(attribute) {
  var name = attribute.localName,
      value = attribute.value.trim();

  // the namespaces are written again when they are needed
  if (attribute.prefix === 'xmlns') {
    return false;
  }

  if (name === 'href') {
    return /^#/.test(value) || /^data:image\/(png|jpeg|gif|webp)[;,]/i.test(value);
  }

  // the attributes of the drawing tools have their own namespace
  if (attribute.namespaceURI && attribute.namespaceURI !== XLINK_NS && name !== 'xmlns' && attribute.prefix !== 'xml') {
    return false;
  }

  return !/^on/i.test(name) && isSafeStyle(value);
}

// only links inside of the document, url(#gradient) or url(data:...); a \ can hide the letters of a link
function isSafeStyle(css) {
  return !/@import|\\|image-set\s*\(/i.test(css) &&
    !/url\(\s*["']?\s*(?!["'#\s]|data:)/i.test(css) && !/javascript:/i.test(css);
}

async function toSVG(file) {
  var url = URL.createObjectURL(file),
      image = new Image();

  try {
    image.src = url;

    await image.decode().catch(function() {
      throw createError('content');
    });

    var scale = Math.min(1, MAX_PIXELS / Math.max(image.naturalWidth, image.naturalHeight)),
        canvas = document.createElement('canvas');

    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

    var context = canvas.getContext('2d');

    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    // always written again: a photo also holds its place and its date
    var size = 'width="' + canvas.width + '" height="' + canvas.height + '"';

    return '<svg xmlns="' + SVG_NS + '" ' + size + ' viewBox="0 0 ' + canvas.width + ' ' + canvas.height + '">' +
      '<image ' + size + ' href="' + canvas.toDataURL(file.type, JPEG_QUALITY) + '"/></svg>';
  } finally {
    URL.revokeObjectURL(url);
  }
}

function createError(code) {
  var error = new Error('image refused: ' + code);

  error.code = code;

  return error;
}
