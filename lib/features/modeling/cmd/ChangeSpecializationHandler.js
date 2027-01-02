import { getDrawnElements } from '../../../util/ConceptUtil';
import { isFigureShown } from '../../../util/FigureUtil';
import { isLabelExternal } from '../../../util/LabelUtil';

import { getFigure } from './SetFigureHandler';

/**
 * Change the specializations of the model, and draw what shows them, see Specializations.
 *
 * Context:
 *   - changes: Array<{ object, attribute, value }>, an undefined value removes the attribute
 *   - concepts: the elements and relationships to draw again
 *   - elements: the nodes and connexions to draw again
 *   - properties: Array<{ concept, properties }>, the new properties of elements and relationships
 */
export default function ChangeSpecializationHandler(commandStack, elementRegistry, modeling, pathMap) {
  this._commandStack = commandStack;
  this._elementRegistry = elementRegistry;
  this._modeling = modeling;
  this._pathMap = pathMap;
}

ChangeSpecializationHandler.$inject = [ 'commandStack', 'elementRegistry', 'modeling', 'pathMap' ];

ChangeSpecializationHandler.prototype.preExecute = function(context) {
  var elementRegistry = this._elementRegistry,
      pathMap = this._pathMap;

  context.drawn = (context.elements || []).concat((context.concepts || []).flatMap(function(concept) {
    return getDrawnElements(elementRegistry, concept);
  }));

  // the figures that may take the proportions of another image
  context.figures = context.drawn.filter(isFigureShown).map(function(shape) {
    return { shape: shape, old: getFigure(pathMap, shape) };
  });
};

ChangeSpecializationHandler.prototype.execute = function(context) {
  context.oldValues = context.changes.map(function(change) {
    return change.object[change.attribute];
  });

  context.changes.forEach(function(change) {
    setAttribute(change.object, change.attribute, change.value);
  });

  return context.drawn.slice();
};

ChangeSpecializationHandler.prototype.revert = function(context) {
  context.changes.forEach(function(change, index) {
    setAttribute(change.object, change.attribute, context.oldValues[index]);
  });

  return context.drawn.slice();
};

ChangeSpecializationHandler.prototype.postExecute = function(context) {
  var commandStack = this._commandStack,
      modeling = this._modeling,
      pathMap = this._pathMap;

  // with the locked values: see UpdateConceptPropertiesHandler
  (context.properties || []).forEach(function(change) {
    modeling.updateConceptProperties(change.concept, change.properties);
  });

  context.figures.forEach(function(figure) {
    if (getFigure(pathMap, figure.shape).ratio !== figure.old.ratio) {
      commandStack.execute('shape.setFigure', { shape: figure.shape, figure: figure.shape.businessObject.figure, old: figure.old });
    }
  });

  // the text on a connexion is a shape: it is created, resized or removed with its text
  context.drawn.filter(isLabelExternal).forEach(function(element) {
    modeling.updateName(element, element.name);
  });
};

function setAttribute(object, attribute, value) {
  if (value === undefined) {
    delete object[attribute];
  } else {
    object[attribute] = value;
  }
}
