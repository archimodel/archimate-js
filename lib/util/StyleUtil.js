import { assign } from 'min-dash';

import { toHex } from './ColorUtil';

// Get a Style Moddle object and serilize it in a style attribute for ShapeImpl or ConnectionImpl
export function serializeStyle(style) {
  var serializedStyle = {};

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

  if (style.textAlign) {
    var textAlignArray = style.textAlign.split('-');
    assign(serializedStyle, {
      textAlignment: textAlignArray[0],
      textPosition: textAlignArray[1]
    });
  }

  if (style.font) {
    assign(serializedStyle, {
      fontName: style.font.name,
      fontSize: style.font.size,
      fontColor: toHex(style.font.color),
      fontStyle: style.font.style
    });
  }
  return serializedStyle;
}
