import { forEach } from 'min-dash';

import { getDrawnElements } from '../../../util/ConceptUtil';

/**
 * Change attributes (name, documentation, modifier...) of the model, a view, an element or
 * a relationship, shown in the current view or not. A new name is drawn on all the nodes
 * and connexions of the current view that show the concept.
 *
 * Context:
 *   - concept: the moddle object
 *   - attributes: Object, an empty value removes the attribute (a name stays, empty)
 */
export default function UpdateConceptHandler(canvas, elementRegistry, modeling) {
  this._canvas = canvas;
  this._elementRegistry = elementRegistry;
  this._modeling = modeling;
}

UpdateConceptHandler.$inject = [
  'canvas',
  'elementRegistry',
  'modeling'
];

UpdateConceptHandler.prototype.preExecute = function(context) {
  var concept = context.concept,
      attributes = context.attributes,
      modeling = this._modeling,
      oldAttributes = context.oldAttributes = {};

  forEach(attributes, function(value, name) {
    oldAttributes[name] = concept[name];
  });

  if ('name' in attributes) {
    getDrawnElements(this._elementRegistry, concept).forEach(function(element) {
      modeling.updateName(element, attributes.name || '');
    });
  }
};

UpdateConceptHandler.prototype.execute = function(context) {
  var concept = context.concept;

  forEach(context.attributes, function(value, name) {

    // the exchange format requires a name
    setAttribute(concept, name, name === 'name' ? value || '' : value);
  });

  return this._getChanged(concept);
};

UpdateConceptHandler.prototype.revert = function(context) {
  var concept = context.concept;

  forEach(context.oldAttributes, function(value, name) {
    setAttribute(concept, name, value);
  });

  return this._getChanged(concept);
};

UpdateConceptHandler.prototype._getChanged = function(concept) {
  var root = this._canvas.getRootElement();

  return root.businessObject === concept ? [ root ] : getDrawnElements(this._elementRegistry, concept);
};

function setAttribute(concept, name, value) {
  if (value === undefined || value === null || (value === '' && name !== 'name')) {
    delete concept[name];
  } else {
    concept[name] = value;
  }
}
