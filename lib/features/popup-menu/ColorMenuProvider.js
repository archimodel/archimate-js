import { getStyleColor, getDefaultStyleColor } from '../../util/StyleUtil';
import { isJunction } from '../../util/JunctionUtil';

// the colors of the palette: a row of greys, a row of standard colors,
// then dark blue, purple and the colors of the ArchiMate layers
export var PALETTE_COLORS = [
  '#000000', '#262626', '#404040', '#595959', '#7f7f7f', '#a6a6a6', '#d9d9d9', '#ffffff',
  '#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0',
  '#002060', '#7030a0', '#ffffb5', '#b5ffff', '#c9e7b7', '#ccccff', '#f5deaa', '#ffe0e0'
];

// the color menus: the popup menu id, and the style attribute they change
export var COLOR_MENUS = {
  font: { id: 'font-color-options', attribute: 'fontColor' },
  fill: { id: 'fill-color-options', attribute: 'fillColor' },
  line: { id: 'line-color-options', attribute: 'lineColor' }
};

// the border of a very light swatch, to be seen on the white menu
var LIGHT_COLOR_BORDER = '#d0d0d0';

/**
 * The color menus of the font, of the fill and of the line of elements:
 * a palette, and "Default" for the color of a new element.
 */
export default function ColorMenuProvider(popupMenu, modeling, translate) {
  this._modeling = modeling;
  this._translate = translate;

  var self = this;

  Object.keys(COLOR_MENUS).forEach(function(kind) {
    popupMenu.registerProvider(COLOR_MENUS[kind].id, {
      getEntries: function(elements) {
        return self.getColorEntries(kind, elements);
      }
    });
  });
}

ColorMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate'
];

/**
 * The entries of a color menu.
 *
 * @param {string} kind font, fill or line
 * @param {Shape|Shape[]} elements
 */
ColorMenuProvider.prototype.getColorEntries = function(kind, elements) {
  var modeling = this._modeling,
      translate = this._translate,
      attribute = COLOR_MENUS[kind].attribute;

  elements = [].concat(elements);

  // the fill is for shapes: the connections and the junctions of a selection keep theirs
  if (kind === 'fill') {
    elements = elements.filter(function(element) {
      return !element.waypoints && !isJunction(element);
    });
  }

  var current = normalize(getStyleColor(elements, kind));

  function setColor(color) {
    var newStyle = {};
    newStyle[attribute] = color;
    modeling.updateStyle(elements, newStyle);
  }

  var entries = PALETTE_COLORS.map(function(color) {
    return {
      title: color,
      id: kind + '-color-' + color.slice(1),
      // the current color is framed
      className: color === current ? 'ajs-color-current' : '',
      group: { id: 'colors' },
      imageUrl: getImageUrl(swatch(color)),
      action: function() {
        setColor(color);
      }
    };
  });

  // the default color of the first element: a fill color depends on the type
  var defaultColor = getDefaultStyleColor(elements[0], kind);

  entries.push({
    title: translate('Default color'),
    label: translate('Default'),
    id: kind + '-color-default',
    className: 'ajs-color-default',
    group: { id: 'default' },
    imageUrl: getImageUrl(swatch(defaultColor)),
    action: function() {

      // each element gets its own default color, in one step of undo when they share it
      var byColor = {};

      elements.forEach(function(element) {
        var color = getDefaultStyleColor(element, kind);
        (byColor[color] = byColor[color] || []).push(element);
      });

      Object.keys(byColor).forEach(function(color) {
        var newStyle = {};
        newStyle[attribute] = color;
        modeling.updateStyle(byColor[color], newStyle);
      });
    }
  });

  return entries;
};

// #RRGGBB or #RRGGBBff as #rrggbb, to compare with the palette; a transparent color stays as it is
function normalize(color) {
  color = (color || '').toLowerCase();

  return color.length === 9 && color.slice(7) === 'ff' ? color.slice(0, 7) : color;
}

function getImageUrl(svg) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

// a square of a color: a very light color (#fxfxfx) gets a border
function swatch(color) {
  var border = /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]/i.test(color) ? ' stroke="' + LIGHT_COLOR_BORDER + '" stroke-width="1"' : '';

  return '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18">' +
    '<rect x="0.5" y="0.5" width="17" height="17" rx="3" ry="3" fill="' + color + '"' + border + ' />' +
    '</svg>';
}
