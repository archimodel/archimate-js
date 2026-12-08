import { assign } from 'min-dash';

import { toHex, getDefaultColor, BLACK_SHADOW, DEFAULT_NOTE_COLOR, DEFAULT_CONNECTION_COLOR } from './ColorUtil';
import { NOTE, CONNECTION_LINE, getLayerType } from './ModelUtil';
import { isJunction } from './JunctionUtil';

/**
 * Get the style of a view node or connection (its <style> and its am:textAlign)
 * as the style attribute of a ShapeImpl or ConnectionImpl.
 *
 * @param {ModdleElement} viewElement <node> or <connection>
 */
export function serializeStyle(viewElement) {
  var serializedStyle = {},
      style = viewElement.style || {};

  if (style.fillColor) {
    assign(serializedStyle, {
      fillColor: toHex(style.fillColor)
    });
  }

  if (style.lineColor) {
    assign(serializedStyle, {
      lineColor: toHex(style.lineColor)
    });
  }
  
  if (style.lineWidth) {
    assign(serializedStyle, {
      lineWidth: style.lineWidth
    });
  }

  if (viewElement.textAlign) {
    var textAlignArray = viewElement.textAlign.split('-');
    assign(serializedStyle, {
      textAlignment: textAlignArray[0],
      textPosition: textAlignArray[1]
    });
  }

  if (style.font) {
    assign(serializedStyle, {
      fontName: style.font.name,
      fontSize: style.font.size,
      fontColor: style.font.color && toHex(style.font.color),
      fontStyle: style.font.style
    });
  }
  return serializedStyle;
}

// the font style of the exchange format: a list of plain, bold, italic and underline, separated by spaces
var FONT_STYLES = [ 'bold', 'italic', 'underline' ];

/**
 * Tell if a font style (e.g. 'bold italic') has a value (e.g. 'italic').
 *
 * @param {string} [fontStyle]
 * @param {string} value
 */
export function hasFontStyle(fontStyle, value) {
  return (fontStyle || '').split(/\s+/).indexOf(value) !== -1;
}

/**
 * Add a value to a font style, or remove it if it is there.
 * Without any value left, the font style is 'plain'.
 *
 * @param {string} [fontStyle]
 * @param {string} value bold, italic or underline
 *
 * @return {string}
 */
export function toggleFontStyle(fontStyle, value) {
  var on = !hasFontStyle(fontStyle, value);

  var values = FONT_STYLES.filter(function(style) {
    return style === value ? on : hasFontStyle(fontStyle, style);
  });

  return values.length ? values.join(' ') : 'plain';
}

// the color of a text without font color
export var DEFAULT_FONT_COLOR = '#000000';

/**
 * The font color of the first of the elements.
 *
 * @param {Shape|Shape[]} elements
 * @return {string}
 */
export function getFontColor(elements) {
  var element = elements.length ? elements[0] : elements;

  return element.style && element.style.fontColor || DEFAULT_FONT_COLOR;
}

// the line width of a new element
export var DEFAULT_LINE_WIDTH = 1;

/**
 * The color of a new element: of its font, of its fill or of its line.
 *
 * @param {Shape} element
 * @param {string} kind font, fill or line
 * @return {string}
 */
export function getDefaultStyleColor(element, kind) {
  if (kind === 'font') {
    return DEFAULT_FONT_COLOR;
  }

  if (kind === 'line') {

    // a relationship and a junction are black, a note connection and the border of a shape are 40% black
    return (element.waypoints && element.type !== CONNECTION_LINE) || isJunction(element) ? DEFAULT_CONNECTION_COLOR : BLACK_SHADOW;
  }

  if (element.type === NOTE) {
    return DEFAULT_NOTE_COLOR;
  }

  return getDefaultColor(element.type, getLayerType(element.type)) || DEFAULT_NOTE_COLOR;
}

/**
 * The style of an element or a connection of a view without <style> (e.g. a model from another tool):
 * the colors and the text alignment of a new one.
 *
 * @param {string} type e.g. 'BusinessActor', 'Label', 'Assignment', 'Line'
 * @param {boolean} isConnection
 *
 * @return {Object} fillColor (shapes), lineColor, textAlignment and textPosition (shapes)
 */
export function getDefaultStyle(type, isConnection) {
  var element = { type: type, waypoints: isConnection ? [] : undefined };

  if (isConnection) {
    return { lineColor: getDefaultStyleColor(element, 'line') };
  }

  var isNote = type === NOTE;

  return {
    fillColor: getDefaultStyleColor(element, 'fill'),
    lineColor: getDefaultStyleColor(element, 'line'),
    textAlignment: isNote ? 'left' : 'center',
    textPosition: isNote ? 'top' : 'middle'
  };
}

/**
 * The color of the first of the elements: of its font, of its fill or of its line.
 *
 * @param {Shape|Shape[]} elements
 * @param {string} kind font, fill or line
 * @return {string}
 */
export function getStyleColor(elements, kind) {
  var element = elements.length ? elements[0] : elements;

  return element.style && element.style[kind + 'Color'] || getDefaultStyleColor(element, kind);
}

/**
 * The line width of the first of the elements.
 *
 * @param {Shape|Shape[]} elements
 * @return {number}
 */
export function getLineWidth(elements) {
  var element = elements.length ? elements[0] : elements;

  return Number(element.style && element.style.lineWidth) || DEFAULT_LINE_WIDTH;
}
