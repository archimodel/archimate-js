import { getFontColor } from '../../util/StyleUtil';
import { getMenuPosition } from '../context-pad/ContextPadProvider';

// the colors of the palette: a row of greys, a row of standard colors,
// then dark blue, purple and the colors of the ArchiMate layers
export var FONT_COLORS = [
  '#000000', '#262626', '#404040', '#595959', '#7f7f7f', '#a6a6a6', '#d9d9d9', '#ffffff',
  '#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0',
  '#002060', '#7030a0', '#ffffb5', '#b5ffff', '#c9e7b7', '#ccccff', '#f5deaa', '#ffe0e0'
];

// the border of a very light swatch, to be seen on the white menu
var LIGHT_COLOR_BORDER = '#d0d0d0';

/**
 * The font color menu, opened by the font color button of the text menu:
 * a palette, and "Other..." for any color (the color dialog of the browser).
 */
export default function FontColorMenuProvider(popupMenu, modeling, translate, canvas, commandStack, eventBus) {
  this._popupMenu = popupMenu;
  this._modeling = modeling;
  this._translate = translate;
  this._canvas = canvas;
  this._commandStack = commandStack;
  this._eventBus = eventBus;

  // the color dialog of the browser, while it is open: see openColorDialog
  this._colorDialog = null;

  this._popupMenu.registerProvider('font-color-options', this);
}

FontColorMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate',
  'canvas',
  'commandStack',
  'eventBus'
];

FontColorMenuProvider.prototype.getEntries = function(elements) {
  var modeling = this._modeling,
      translate = this._translate,
      self = this;

  var current = getFontColor(elements).slice(0, 7).toLowerCase();

  var entries = FONT_COLORS.map(function(color) {
    return {
      title: color,
      id: 'font-color-' + color.slice(1),
      // the current color is framed
      className: color === current ? 'ajs-font-color-current' : '',
      group: { id: 'colors' },
      imageUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(swatch(color)),
      action: function() {
        modeling.updateStyle(elements, { fontColor: color });
      }
    };
  });

  entries.push({
    title: translate('Other color'),
    label: translate('Other...'),
    id: 'font-color-other',
    className: 'ajs-font-color-other',
    group: { id: 'other' },
    action: function() {
      self.openColorDialog(elements);
    }
  });

  return entries;
};

/**
 * The color dialog of the browser, for a color out of the palette:
 * no transparency, a color as #rrggbb.
 *
 * Its field is placed where the menu was: Safari shows its dialog next to the field.
 * A color is applied as soon as it is chosen (input event): on macOS, change comes only
 * when the dialog is closed. All the colors chosen in one dialog are one step of undo.
 *
 * @param {Shape|Shape[]} elements
 */
FontColorMenuProvider.prototype.openColorDialog = function(elements) {
  var modeling = this._modeling,
      commandStack = this._commandStack,
      eventBus = this._eventBus;

  var position = getMenuPosition(this._canvas, elements);

  this._popupMenu.close();
  this.closeColorDialog();

  var input = document.createElement('input');
  input.type = 'color';
  input.value = getFontColor(elements).slice(0, 7);
  input.className = 'ajs-font-color-input';
  input.style.position = 'fixed';
  input.style.left = position.x + 'px';
  input.style.top = position.y + 'px';
  input.style.width = '1px';
  input.style.height = '1px';
  input.style.padding = '0';
  input.style.border = '0';
  input.style.opacity = '0';
  input.style.pointerEvents = 'none';

  // true while the last command of the stack is the color applied by this dialog
  var lastIsOurs = false;

  function onCommandStackChanged() {
    lastIsOurs = false;
  }

  function apply() {
    if (lastIsOurs) {
      commandStack.undo();
    }

    modeling.updateStyle(elements, { fontColor: input.value });
    lastIsOurs = true;
  }

  eventBus.on('commandStack.changed', onCommandStackChanged);
  input.addEventListener('input', apply);
  input.addEventListener('change', () => {
    if (!lastIsOurs || getFontColor(elements) !== input.value) {
      apply();
    }
    this.closeColorDialog();
  });

  this._colorDialog = {
    input: input,
    close: function() {
      eventBus.off('commandStack.changed', onCommandStackChanged);
      input.remove();
    }
  };

  document.body.appendChild(input);
  input.click();
};

/**
 * Forget the color dialog of the browser, if any (closed without a choice, or chosen).
 */
FontColorMenuProvider.prototype.closeColorDialog = function() {
  if (this._colorDialog) {
    this._colorDialog.close();
    this._colorDialog = null;
  }
};

// a square of a color: a very light color (#fxfxfx) gets a border
function swatch(color) {
  var border = /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]/i.test(color) ? ' stroke="' + LIGHT_COLOR_BORDER + '" stroke-width="1"' : '';

  return '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18">' +
    '<rect x="0.5" y="0.5" width="17" height="17" rx="3" ry="3" fill="' + color + '"' + border + ' />' +
    '</svg>';
}
