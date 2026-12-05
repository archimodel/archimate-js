import { toggleFontStyle } from '../../util/StyleUtil';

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


export default function TextMenuProvider(popupMenu, modeling, translate) {
  this._popupMenu = popupMenu;
  this._modeling = modeling;
  this._translate = translate;

  this._options = TEXT_OPTIONS;

  this._popupMenu.registerProvider('text-options', this);
}


TextMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate'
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

  return entries;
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
