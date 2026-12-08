import {
  domify,
  remove as domRemove
} from 'min-dom';

// the strengths suggested by the exchange format (InfluenceStrengthEnum): any text is allowed
export var STRENGTH_SUGGESTIONS = [ '+', '++', '-', '--', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10' ];

/**
 * The 'Strength' panel of an Influence relationship, opened by the '+/-' entry
 * of its context pad: a text field, with the suggested strengths.
 * Enter or leaving the field saves the strength, Escape closes without saving.
 */
export default function StrengthPanel(eventBus, modeling, translate, canvas) {
  this._modeling = modeling;
  this._canvas = canvas;
  this._translate = translate;
  this._panel = null;

  var self = this;

  eventBus.on([ 'canvas.viewbox.changing', 'diagram.destroy', 'popupMenu.open' ], function() {
    self.close();
  });
}

StrengthPanel.$inject = [
  'eventBus',
  'modeling',
  'translate',
  'canvas'
];

/**
 * @param {djs.model.Connection} connection an Influence relationship
 * @param {Point} position in page coordinates
 */
StrengthPanel.prototype.open = function(connection, position) {
  var self = this,
      modeling = this._modeling,
      translate = this._translate;

  this.close();

  var value = connection.businessObject.relationshipRef.modifier || '';

  var panel = this._panel = domify(
    '<div class="djs-popup ajs-strength-panel" role="dialog">' +
      '<div class="djs-popup-header"><h3 class="djs-popup-title"></h3></div>' +
      '<div class="djs-popup-search"><input type="text" list="ajs-strength-suggestions" autocomplete="off" /></div>' +
      '<datalist id="ajs-strength-suggestions"></datalist>' +
    '</div>'
  );

  panel.querySelector('.djs-popup-title').textContent = translate('Strength');

  var datalist = panel.querySelector('datalist');

  STRENGTH_SUGGESTIONS.forEach(function(suggestion) {
    var option = document.createElement('option');
    option.value = suggestion;
    datalist.appendChild(option);
  });

  var input = panel.querySelector('input');
  input.value = value;
  input.setAttribute('aria-label', translate('Strength'));

  panel.style.left = position.x + 'px';
  panel.style.top = position.y + 'px';

  var done = false;

  function save() {
    if (done) {
      return;
    }

    done = true;

    var newValue = input.value.trim();

    self.close();

    if (newValue !== value) {
      modeling.updateRelationshipAttribute(connection, 'modifier', newValue);
    }
  }

  input.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      save();
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      done = true;
      self.close();
    }

    // the keys stay in the field (no canvas shortcut)
    event.stopPropagation();
  });

  input.addEventListener('blur', save);

  // in the canvas container, as the popup menus: it gets their style
  this._canvas.getContainer().appendChild(panel);

  input.focus();
  input.select();

  return panel;
};

StrengthPanel.prototype.isOpen = function() {
  return !!this._panel;
};

StrengthPanel.prototype.close = function() {
  var panel = this._panel;

  if (panel) {
    this._panel = null;
    domRemove(panel);
  }
};
