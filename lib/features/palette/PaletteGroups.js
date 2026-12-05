import { classes as domClasses, query as domQuery, queryAll as domQueryAll } from 'min-dom';

import { escapeHTML } from 'diagram-js/lib/util/EscapeUtil';

var STORAGE_KEY = 'archimate-js.palette.groups';

var COLLAPSED_CLS = 'ajs-collapsed';

/**
 * Lets the user collapse and expand each group of the palette.
 *
 * The state of the groups is remembered in the browser (localStorage).
 */
export default function PaletteGroups(eventBus) {
  var self = this;

  this._state = readState();
  this._defaults = {};

  eventBus.on('palette.create', function(event) {
    self._container = event.container;
  });

  // also fired each time the palette is rebuilt
  eventBus.on('palette.changed', function() {
    self._update();
  });
}

PaletteGroups.$inject = [ 'eventBus' ];

/**
 * The palette entry showing the header of a group.
 *
 * @param {string} group
 * @param {string} label
 * @param {boolean} collapsed is the group collapsed until the user changes it?
 */
PaletteGroups.prototype.createHeader = function(group, label, collapsed) {
  var self = this;

  this._defaults[group] = collapsed;

  return {
    group: group,
    html: '<button type="button" class="entry ajs-palette-header">' +
            '<span class="ajs-palette-chevron"></span>' +
            '<span class="ajs-palette-label">' + escapeHTML(label) + '</span>' +
          '</button>',
    title: label,
    label: label,
    action: {
      click: function() {
        self.toggle(group);
      }
    }
  };
};

PaletteGroups.prototype.isCollapsed = function(group) {
  return group in this._state ? this._state[group] : !!this._defaults[group];
};

PaletteGroups.prototype.toggle = function(group) {
  this._state[group] = !this.isCollapsed(group);

  writeState(this._state);

  this._update();
};

PaletteGroups.prototype._update = function() {
  var self = this;

  if (!this._container) {
    return;
  }

  domQueryAll('.group', this._container).forEach(function(element) {
    var header = domQuery('.ajs-palette-header', element);

    if (!header) {
      return;
    }

    var collapsed = self.isCollapsed(element.getAttribute('data-group'));

    header.setAttribute('aria-expanded', String(!collapsed));
    domClasses(element).toggle(COLLAPSED_CLS, collapsed);
  });
};


// helpers //////////////////////

function readState() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
  } catch (e) {
    return {};
  }
}

function writeState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {

    // storage not available: the state lasts until the page is closed
  }
}
