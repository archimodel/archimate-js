import { toggleFontStyle } from '../../util/StyleUtil';

// the color of a text without font color
export var DEFAULT_FONT_COLOR = '#000000';

// the event fired when the font color button is clicked: an application listening to it
// opens its own color dialog, and returns true; else the color dialog of the browser opens
export var FONT_COLOR_EVENT = 'textMenu.fontColor';

const TEXT_OPTIONS = [ {
  label: 'Bold',
  group: 'style',
  id: 'text-bold',
  className: 'archimate-text-bold',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 6 3 l 0 16 l 7 0 a 1 0.85 90 0 0 0 -9 a 1 0.85 90 0 0 0 -7 l -7 0 m 2.5 2 l 3 0 a 1 0.85 90 0 1 0 4.5 l -3 0 m 0 2 l 3 0 a 1 0.85 90 0 1 0.5 5.5 l -3.5 0" /></svg>',
  // bold and italic are switched on and off: see getNewStyle
  fontStyle: 'bold'
}, {
  label: 'Italic',
  group: 'style',
  id: 'text-italic',
  className: 'archimate-text-italic',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 16.5 3 l -2 1.5 l -4 13 l 2 1.5 l -7 0 l 2 -1.5 l 4 -13 l -2 -1.5" /></svg>',
  fontStyle: 'italic'
}, {
  label: 'Top',
  group: 'position',
  id: 'top-position',
  className: 'archimate-text-top-position',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 2 2 l 18 0 l 0 2 l -18 0 m 4 2 l 10 0 l 0 2 l -10 0 m -2 2 l 14 0 l 0 2 l -14 0" /></svg>',
  newStyle: {
    textPosition: 'top'
  }
}, {
  label: 'Middle',
  group: 'position',
  id: 'middle-position',
  className: 'archimate-text-middle-position',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 2 6 l 18 0 l 0 2 l -18 0 m 4 2 l 10 0 l 0 2 l -10 0 m -2 2 l 14 0 l 0 2 l -14 0" /></svg>',
  newStyle: {
    textPosition: 'middle'
  }
}, {
  label: 'Bottom',
  group: 'position',
  id: 'bottom-position',
  className: 'archimate-text-bottom-position',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 2 10 l 18 0 l 0 2 l -18 0 m 4 2 l 10 0 l 0 2 l -10 0 m -2 2 l 14 0 l 0 2 l -14 0" /></svg>',
  newStyle: {
    textPosition: 'bottom'
  }
}, {
  label: 'Left',
  group: 'alignment',
  id: 'left-alignment',
  className: 'archimate-text-left-alignment',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 2 2 l 18 0 l 0 2 l -18 0 m 0 2 l 10 0 l 0 2 l -10 0 m 0 2 l 14 0 l 0 2 l -14 0 m 0 2 l 6 0 l 0 2 l -6 0 m 0 2 l 18 0 l 0 2 l -18 0" /></svg>',
  newStyle: {
    textAlignment: 'left'
  }
}, {
  label: 'Center',
  group: 'alignment',
  id: 'center-alignment',
  className: 'archimate-text-center-alignment',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 2 2 l 18 0 l 0 2 l -18 0 m 4 2 l 10 0 l 0 2 l -10 0 m -2 2 l 14 0 l 0 2 l -14 0 m 4 2 l 6 0 l 0 2 l -6 0 m -6 2 l 18 0 l 0 2 l -18 0" /></svg>',
  newStyle: {
    textAlignment: 'center'
  }
}, {
  label: 'Right',
  group: 'alignment',
  id: 'right-alignment',
  className: 'archimate-text-right-alignment',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 2 2 l 18 0 l 0 2 l -18 0 m 8 2 l 10 0 l 0 2 l -10 0 m -4 2 l 14 0 l 0 2 l -14 0 m 8 2 l 6 0 l 0 2 l -6 0 m -12 2 l 18 0 l 0 2 l -18 0" /></svg>',
  newStyle: {
    textAlignment: 'right'
  }
}, /*{
  label: 'Underline',
  id: 'text-underline',
  className: 'archimate-text-underline',
  imageSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="" /></svg>',
  newStyle: {
    fontStyle: 'underline'
  }
}*/
];


export default function TextMenuProvider(popupMenu, modeling, translate, eventBus) {
  this._popupMenu = popupMenu;
  this._modeling = modeling;
  this._translate = translate;
  this._eventBus = eventBus;

  this._options = TEXT_OPTIONS;

  this._popupMenu.registerProvider('text-options', this);
}


TextMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate',
  'eventBus'
];


TextMenuProvider.prototype.getEntries = function(elements) {
/*
  var colorIcon = domify(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="100%">
      <rect rx="2" x="1" y="1" width="22" height="22" fill="var(--fill-color)" stroke="var(--stroke-color)"></rect>
    </svg>
  `);
*/

    //colorIcon.style.setProperty('--fill-color', color.fill || 'white');
    //colorIcon.style.setProperty('--stroke-color', color.stroke || 'rgb(34, 36, 42)');

    var modeling = this._modeling,
      translate = this._translate;
      
    var entries = this._options.map(function(option) {
    return {
      title: translate(option.label),
      id: option.id,
      className: option.className,
      // one row of the menu by group: style, position, alignment
      group: { id: option.group },
      imageUrl: 'data:image/svg+xml;utf8,'+encodeURIComponent(option.imageSvg),
      action: function() {
        modeling.updateStyle(elements, getNewStyle(option, elements));
      }
    };
  });

  entries.splice(2, 0, this._getFontColorEntry(elements));

  return entries;
};

/**
 * The font color button: a rounded square in the color of the text, after Bold and Italic.
 */
TextMenuProvider.prototype._getFontColorEntry = function(elements) {
  var self = this;

  var fontColor = getFontColor(elements);

  // a very light color (#fxfxfx) gets a light border, to be seen on the white menu
  var border = isVeryLight(fontColor) ? ' stroke="' + LIGHT_COLOR_BORDER + '" stroke-width="1"' : '';

  var imageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">' +
    '<rect x="1" y="1" width="20" height="20" rx="4" ry="4" fill="' + fontColor + '"' + border + ' />' +
    '</svg>';

  return {
    title: this._translate('Font color'),
    id: 'font-color',
    className: 'archimate-text-font-color',
    group: { id: 'style' },
    imageUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(imageSvg),
    action: function() {
      self.chooseFontColor(elements);
    }
  };
};

/**
 * Let the user choose the font color of elements: in the dialog of the application, if it
 * listens to FONT_COLOR_EVENT and returns true, else in the color dialog of the browser.
 *
 * @param {Shape|Shape[]} elements
 */
TextMenuProvider.prototype.chooseFontColor = function(elements) {
  var modeling = this._modeling;

  this._popupMenu.close();

  var handled = this._eventBus.fire(FONT_COLOR_EVENT, {
    elements: elements,
    fontColor: getFontColor(elements)
  });

  if (handled) {
    return;
  }

  // the dialog of the browser: no transparency, a color as #rrggbb
  // (a field left by a dialog closed without a choice is removed first)
  document.querySelectorAll('.ajs-font-color-input').forEach(function(old) {
    old.remove();
  });

  var input = document.createElement('input');
  input.type = 'color';
  input.value = getFontColor(elements).slice(0, 7);
  input.style.position = 'fixed';
  input.style.opacity = '0';
  input.style.pointerEvents = 'none';
  input.className = 'ajs-font-color-input';

  input.addEventListener('change', function() {
    modeling.updateStyle(elements, { fontColor: input.value });
    input.remove();
  });

  document.body.appendChild(input);
  input.click();
};


// bold and italic are switched on or off, after the style of the first element
function getNewStyle(option, elements) {
  if (!option.fontStyle) {
    return option.newStyle;
  }

  var element = elements.length ? elements[0] : elements;

  return {
    fontStyle: toggleFontStyle(element.style && element.style.fontStyle, option.fontStyle)
  };
}

// the border of the font color button, for a very light color
var LIGHT_COLOR_BORDER = '#ececec';

// a color matching #fxfxfx: its red, green and blue start with f (e.g. #ffffff, #f8f0fa, #fafafaff)
function isVeryLight(color) {
  return /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]/i.test(color);
}

// the font color of the first element
function getFontColor(elements) {
  var element = elements.length ? elements[0] : elements;

  return element.style && element.style.fontColor || DEFAULT_FONT_COLOR;
}
