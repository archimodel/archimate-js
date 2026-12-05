/**
 * The font of a text: its name and size, as in the exchange format (<font name="Arial" size="10">).
 *
 * A text is drawn in the font of the model when the computer has it,
 * else in the default font of archimate-js, keeping its size, weight and style.
 * The name read from the model is kept as it is, so that saving does not change it.
 */

import { FONTNAME_DEFAULT, FONTSIZE_DEFAULT } from '../draw/TextRenderer';

export { FONTNAME_DEFAULT, FONTSIZE_DEFAULT };

/**
 * Common fonts offered to the user, the default one first.
 * Only the ones the computer has should be offered: see getAvailableFonts.
 */
export var COMMON_FONTS = [
  FONTNAME_DEFAULT,
  'Arial',
  'Calibri',
  'Cambria',
  'Courier New',
  'Georgia',
  'Helvetica',
  'Segoe UI',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana'
];

/**
 * Font sizes offered to the user, in points (the unit of the exchange format).
 */
export var COMMON_FONT_SIZES = [ 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24 ];

// the size of the default font, in points: 13 px
export var FONTSIZE_DEFAULT_PT = FONTSIZE_DEFAULT * 3 / 4;

/**
 * @param {number} [points] a font size of the exchange format
 *
 * @return {number} the size in pixels (1 pt = 4/3 px), the default size without size
 */
export function pointsToPixels(points) {
  return points > 0 ? points * 4 / 3 : FONTSIZE_DEFAULT;
}

/**
 * The CSS font family of a text: its font, then the default font of archimate-js,
 * that the browser uses when the computer does not have the font.
 *
 * @param {string} [fontName]
 *
 * @return {string} e.g. "Arial", Quicksand, sans-serif
 */
export function getFontFamily(fontName) {
  var fallback = FONTNAME_DEFAULT + ', sans-serif';

  if (!fontName || fontName === FONTNAME_DEFAULT) {
    return fallback;
  }

  return '"' + fontName.replace(/["\\]/g, '') + '", ' + fallback;
}

// the generic families a missing font falls back to
var GENERIC_FONTS = [ 'monospace', 'serif', 'sans-serif' ];

var TEST_TEXT = 'mmmmmmmmmmlli WW@#ArchiMate 0123456789';

var availableFonts = {};

/**
 * Tell if the computer has a font. The width of a text written in the font is compared with
 * its width in generic fonts: the font is missing if it is the same as in all of them.
 * (document.fonts.check is not reliable: some browsers tell true for a font they do not have.)
 *
 * @param {string} fontName
 *
 * @return {boolean}
 */
export function isFontAvailable(fontName) {
  if (!fontName) {
    return false;
  }

  if (fontName in availableFonts) {
    return availableFonts[fontName];
  }

  var context = document.createElement('canvas').getContext('2d');

  var name = fontName.replace(/["\\]/g, '');

  var available = GENERIC_FONTS.some(function(generic) {
    context.font = '72px ' + generic;
    var genericWidth = context.measureText(TEST_TEXT).width;

    context.font = '72px "' + name + '", ' + generic;
    return context.measureText(TEST_TEXT).width !== genericWidth;
  });

  // the default font is loaded by the page (web font): it may not be loaded yet
  if (fontName !== FONTNAME_DEFAULT || available) {
    availableFonts[fontName] = available;
  }

  return available || fontName === FONTNAME_DEFAULT;
}

/**
 * The common fonts that the computer has, the default one always first.
 *
 * @return {string[]}
 */
export function getAvailableFonts() {
  return COMMON_FONTS.filter(function(fontName) {
    return fontName === FONTNAME_DEFAULT || isFontAvailable(fontName);
  });
}
