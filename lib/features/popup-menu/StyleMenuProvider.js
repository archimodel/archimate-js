import { getStyleColor, getLineWidth } from '../../util/StyleUtil';
import { getMenuPosition } from '../context-pad/ContextPadProvider';
import { COLOR_MENUS } from './ColorMenuProvider';
import { isJunction } from '../../util/JunctionUtil';

// the widths of the line width menu, in pixels
export var LINE_WIDTHS = [ 1, 2, 3, 4, 5 ];

// the border of a very light swatch, to be seen on the white menu
var LIGHT_COLOR_BORDER = '#ececec';

/**
 * The style menu, opened by the brush of the context pad: the fill color (not for a connection),
 * the line color and the line width of elements. Each opens its own menu at the same place.
 * Also the line width menu.
 */
export default function StyleMenuProvider(popupMenu, modeling, translate, canvas) {
  this._popupMenu = popupMenu;
  this._modeling = modeling;
  this._translate = translate;
  this._canvas = canvas;

  var self = this;

  popupMenu.registerProvider('style-options', {
    getEntries: function(elements) {
      return self.getStyleEntries(elements);
    }
  });

  popupMenu.registerProvider('line-width-options', {
    getEntries: function(elements) {
      return self.getLineWidthEntries(elements);
    }
  });
}

StyleMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate',
  'canvas'
];

StyleMenuProvider.prototype.getStyleEntries = function(elements) {
  var translate = this._translate,
      self = this;

  elements = [].concat(elements);

  // the fill is for shapes: a connection and a junction have none
  var shapes = elements.filter(function(element) {
    return !element.waypoints && !isJunction(element);
  });

  var fillColor = shapes.length ? getStyleColor(shapes, 'fill') : null,
      lineColor = getStyleColor(elements, 'line');

  // a very light color (#fxfxfx) gets a light border, to be seen on the white menu
  var fillBorder = fillColor && isVeryLight(fillColor) ? ' stroke="' + LIGHT_COLOR_BORDER + '" stroke-width="1"' : '';

  var fillSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">' +
    '<rect x="1" y="1" width="20" height="20" rx="4" ry="4" fill="' + fillColor + '"' + fillBorder + ' />' +
    '</svg>';

  // a square border of 5px, in the line color
  var lineSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">' +
    '<rect x="3.5" y="3.5" width="15" height="15" fill="none" stroke="' + lineColor + '" stroke-width="5" />' +
    '</svg>';

  // three lines: thin, medium and wide
  var widthSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">' +
    '<rect x="2" y="4" width="18" height="1" />' +
    '<rect x="2" y="9" width="18" height="2.5" />' +
    '<rect x="2" y="15" width="18" height="4" />' +
    '</svg>';

  function open(id) {
    return function() {
      self.openMenu(elements, id);
    };
  }

  var entries = [ {
    title: translate('Fill Color'),
    id: 'fill-color',
    className: 'archimate-style-fill-color',
    group: { id: 'style' },
    imageUrl: getImageUrl(fillSvg),
    action: open(COLOR_MENUS.fill.id)
  }, {
    title: translate('Line Color'),
    id: 'line-color',
    className: 'archimate-style-line-color',
    group: { id: 'style' },
    imageUrl: getImageUrl(lineSvg),
    action: open(COLOR_MENUS.line.id)
  }, {
    title: translate('Line Width'),
    id: 'line-width',
    className: 'archimate-style-line-width',
    group: { id: 'style' },
    imageUrl: getImageUrl(widthSvg),
    action: open('line-width-options')
  } ];

  // connections only: no fill
  return shapes.length ? entries : entries.slice(1);
};

StyleMenuProvider.prototype.getLineWidthEntries = function(elements) {
  var modeling = this._modeling,
      translate = this._translate;

  var current = getLineWidth(elements);

  return LINE_WIDTHS.map(function(width) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="18">' +
      '<rect x="1" y="' + (9 - width / 2) + '" width="28" height="' + width + '" />' +
      '</svg>';

    return {
      title: translate('{width} px', { width: width }),
      label: translate('{width} px', { width: width }),
      id: 'line-width-' + width,
      // the current width is framed
      className: width === current ? 'ajs-line-width-current' : '',
      group: { id: 'widths' },
      imageUrl: getImageUrl(svg),
      action: function() {
        modeling.updateStyle(elements, { lineWidth: width });
      }
    };
  });
};

/**
 * Open a menu of the style menu in its place.
 *
 * @param {Shape|Shape[]} elements
 * @param {string} id the id of the popup menu
 */
StyleMenuProvider.prototype.openMenu = function(elements, id) {
  this._popupMenu.close();
  this._popupMenu.open(elements, id, getMenuPosition(this._canvas, elements));
};

function getImageUrl(svg) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

// a color matching #fxfxfx: its red, green and blue start with f (e.g. #ffffff, #f8f0fa, #fafafaff)
function isVeryLight(color) {
  return /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]/i.test(color);
}
