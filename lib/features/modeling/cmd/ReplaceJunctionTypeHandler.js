import { getElements, getRelationships, getViews } from '../../../util/ModelUtil';

/**
 * Change a junction from And to Or, or back. The type of a moddle element is
 * read-only: a new element of the new type replaces the junction element, with
 * the same identifier, in the model, in its relationships and in all the views.
 */
export default function ReplaceJunctionTypeHandler(eventBus, canvas, archimateFactory) {
  this._eventBus = eventBus;
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
}

ReplaceJunctionTypeHandler.$inject = [
  'eventBus',
  'canvas',
  'archimateFactory'
];

ReplaceJunctionTypeHandler.prototype.execute = function(context) {
  var shape = context.shape,
      oldElement = shape.businessObject.elementRef,
      model = this._canvas.getRootElement().modelRef;

  var newElement = context.newElement || this._archimateFactory.createElement(context.newType, {
    identifier: oldElement.identifier,
    name: oldElement.name,
    documentation: oldElement.documentation,
    properties: oldElement.properties
  });

  context.oldElement = oldElement;
  context.newElement = newElement;
  context.oldType = shape.type;

  replaceElement(model, oldElement, newElement);

  shape.type = context.newType;

  this._eventBus.fire('elements.changed', { elements: [ shape ] });

  return [ shape ];
};

ReplaceJunctionTypeHandler.prototype.revert = function(context) {
  var shape = context.shape,
      model = this._canvas.getRootElement().modelRef;

  replaceElement(model, context.newElement, context.oldElement);

  shape.type = context.oldType;

  this._eventBus.fire('elements.changed', { elements: [ shape ] });

  return [ shape ];
};

// helpers //////////////////////

/**
 * Replace an element by another one in the model: in <elements>,
 * as source or target of the relationships, as elementRef of the nodes of the views.
 */
function replaceElement(model, oldElement, newElement) {
  var elements = getElements(model),
      index = elements.indexOf(oldElement);

  if (index !== -1) {
    elements[index] = newElement;
    newElement.$parent = oldElement.$parent;
  }

  getRelationships(model).forEach(function(relationship) {
    if (relationship.source === oldElement) {
      relationship.source = newElement;
    }

    if (relationship.target === oldElement) {
      relationship.target = newElement;
    }
  });

  getViews(model).forEach(function(view) {
    replaceInNodes(view.node || [], oldElement, newElement);
  });
}

function replaceInNodes(nodes, oldElement, newElement) {
  nodes.forEach(function(node) {
    if (node.elementRef === oldElement) {
      node.elementRef = newElement;
    }

    replaceInNodes(node.node || [], oldElement, newElement);
  });
}
