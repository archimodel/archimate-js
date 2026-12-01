import { assign } from 'min-dash';

import { toHex } from './ColorUtil';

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
