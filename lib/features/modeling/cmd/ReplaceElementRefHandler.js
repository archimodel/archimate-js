import { remove as collectionRemove } from 'diagram-js/lib/util/Collections';

import { logger } from "../../../util/Logger";
import { NODE_ELEMENT, getElements } from "../../../util/ModelUtil";

export default function ReplaceElementRefHandler(eventBus, canvas, archimateFactory) {
  this._eventBus = eventBus;
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
}

ReplaceElementRefHandler.$inject = [
  'eventBus',
  'canvas',
  'archimateFactory'
];

// Replace Archimate element reference with an another Archimate element defined in the Archimate model 
// with the same Archimate type

ReplaceElementRefHandler.prototype.execute = function(context) {
  logger.log(context);
  var shape = context.shape,
    newElementRef = context.newElementRef,
    oldElementRef = context.oldElementRef || shape.businessObject.elementRef,
    elements = [];

  var eventBus = this._eventBus,
    canvas = this._canvas,
    archimateFactory = this._archimateFactory;

  if (shape.businessObject.type === NODE_ELEMENT) {

    if (!newElementRef) {

      // a new element of the type of the shape
      newElementRef = context.createdElementRef || archimateFactory.createElement(shape.type, { name: shape.name });
      archimateFactory.addElement(canvas._rootElement.modelRef, newElementRef);
      context.createdElementRef = newElementRef;
    }

    shape.name = newElementRef.name;
    shape.businessObject.elementRef = newElementRef;

    context.oldElementRef = oldElementRef;

    elements.push(shape);
  }

  eventBus.fire('elements.changed', { elements });
  return elements;
};

ReplaceElementRefHandler.prototype.revert = function(context) {
  logger.log(context);
  var shape = context.shape,
    oldElementRef = context.oldElementRef,
    createdElementRef = context.createdElementRef,
    elements = [];

  var eventBus = this._eventBus,
    canvas = this._canvas;

  if (shape.businessObject.type === NODE_ELEMENT) {

    // remove the element created by execute
    if (createdElementRef) {
      collectionRemove(getElements(canvas._rootElement.modelRef), createdElementRef);
    }

    if (oldElementRef) {
      shape.businessObject.elementRef = oldElementRef;
      shape.name = oldElementRef.name;
    } else {
      delete shape.businessObject.elementRef;
    }

    elements.push(shape);
    eventBus.fire('elements.changed', { elements });
  }

  return elements;
};
