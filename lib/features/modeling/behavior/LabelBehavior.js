import {
  assign
} from 'min-dash';

import inherits from 'inherits-browser';

import {
  is,
  getViewElement,
  getElementRef
} from '../../../util/ModelUtil';

import {
  isLabelExternal,
  getExternalLabelMid,
  getLabelBounds,
  getNameLabel,
  getStrengthLabel,
  isStrengthLabel,
  hasExternalLabel,
  isLabel
} from '../../../util/LabelUtil';

import {
  getDrawnText,
  isLabelShapeHidden
} from '../../label-editing/LabelUtil';

import {
  getLabelAdjustment
} from './util/LabelLayoutUtil';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import {
  getNewAttachPoint
} from 'diagram-js/lib/util/AttachUtil';

import {
  getMid,
  roundPoint
} from 'diagram-js/lib/layout/LayoutUtil';

import {
  delta
} from 'diagram-js/lib/util/PositionUtil';

import {
  sortBy,
  forEach
} from 'min-dash';

import {
  getDistancePointLine,
  perpendicularFoot
} from './util/GeometricUtil';

import { logger } from "../../../util/Logger";
import { ARCHIMATE_ELEMENT } from '../../../metamodel/Concept';

var NULL_DIMENSIONS = {
  width: 0,
  height: 0
};

var NAME_PROPERTY = 'name';

/**
 * A component that makes sure that external labels are added
 * together with respective elements and properly updated (DI wise)
 * during move.
 *
 * @param {EventBus} eventBus
 * @param {Modeling} modeling
 * @param {ArchimateFactory} archimateFactory
 * @param {TextRenderer} textRenderer
 */
export default function LabelBehavior(
    eventBus, modeling, archimateFactory,
    textRenderer) {

  CommandInterceptor.call(this, eventBus);

  // update label if name property was updated
  this.postExecute('element.updateProperties', function(event) {
    logger.log({event});
    var context = event.context,
        element = context.element,
        properties = context.properties;

    if (NAME_PROPERTY in properties) {
      modeling.updateName(element, properties[NAME_PROPERTY]);
    }
  });

  // create label shape after shape/connection was created
  this.postExecute([ 'shape.create', 'connection.create' ], function(event) {
    logger.log({event});

    var context = event.context,
        hints = context.hints || {};

    if (hints.createElementsBehavior === false) {
      return;
    }

    var element = context.shape || context.connection,
        viewElement = getViewElement(element);

    if (isLabel(element) || !isLabelExternal(element)) {
      logger.log('if isLabel(element) || !isLabelExternal(element)');
      return;
    }

    // only create label if attribute available
    if (!getDrawnText(element)) {
      logger.log('if !getDrawnText(element)');
      return;
    }

    var labelCenter = getExternalLabelMid(element);

    var labelDimensions = getLabelBounds(textRenderer, element, labelCenter, getDrawnText(element));

    modeling.createLabel(element, labelCenter, {
      id: viewElement.id + '_label',
      hidden: isLabelShapeHidden(element),
      width: labelDimensions.width,
      height: labelDimensions.height
    });
  });

  // the label fits its text in its new font, around its middle
  this.postExecute('element.updateStyle', function(event) {
    forEach(event.context.targets, function(target) {
      var element = target.element,
          label = getNameLabel(element);

      if (label && isLabelExternal(element)) {
        modeling.resizeShape(label, getLabelBounds(textRenderer, element, getMid(label), getDrawnText(element)), NULL_DIMENSIONS);
      }
    });
  });

  // the middle of a label is saved in its view element (am:labelX, am:labelY),
  // after each change, its undo and its redo
  eventBus.on('elements.changed', function(event) {
    forEach(event.elements, function(element) {
      var labelTarget = element.labelTarget || element;

      if (isLabelExternal(labelTarget)) {
        saveLabelMid(labelTarget);
      }
    });
  });

  // update label after label shape was deleted
  this.postExecute('shape.delete', function(event) {
    logger.log({event});
    var context = event.context,
        labelTarget = context.labelTarget,
        hints = context.hints || {};

    // a label removed with its connexion or its node (nested) leaves the model as it is
    if (!labelTarget || hints.unsetLabel === false || hints.nested) {
      return;
    }

    // the strength label: the strength is removed
    if (isStrengthLabel(context.shape)) {
      modeling.updateRelationshipAttribute(labelTarget, 'modifier', '');
      return;
    }

    modeling.updateLabel(labelTarget, null, null, { removeShape: false });
  });

  // update di information on label creation
  //  this.postExecute([ 'label.create' ], function(event) {
  this.postExecute([ 'no.call' ], function(event) {
    logger.log({event});
  

    var context = event.context,
        element = context.shape,
        viewElement,
        elementRef;

    // we want to trigger on real labels only
    if (!element.labelTarget) {
      return;
    }

    var tempElementRef = getElementRef(element.labelTarget);
    
    if (!is(tempElementRef, ARCHIMATE_ELEMENT)) {
      return;
    }
    
    tempElementRef = getElementRef(element);

    // we want to trigger on board elements only
    if (!is(tempElementRef, ARCHIMATE_ELEMENT)) {
      return;
    }

    viewElement = getViewElement(element);
    elementRef = getElementRef(element);

    assign(viewElement.bounds, {
      x: element.x,
      y: element.y,
      w: element.width,
      h: element.height
    });
  });

  function getVisibleLabelAdjustment(event, label) {

    var context = event.context,
        connection = context.connection,
        hints = assign({}, context.hints),
        newWaypoints = context.newWaypoints || connection.waypoints,
        oldWaypoints = context.oldWaypoints;


    if (typeof hints.startChanged === 'undefined') {
      hints.startChanged = !!hints.connectionStart;
    }

    if (typeof hints.endChanged === 'undefined') {
      hints.endChanged = !!hints.connectionEnd;
    }

    return getLabelAdjustment(label, newWaypoints, oldWaypoints, hints);
  }

  this.postExecute([
    'connection.layout',
    'connection.updateWaypoints'
  ], function(event) {
    logger.log({event});
    var context = event.context,
        hints = context.hints || {};

    if (hints.labelBehavior === false) {
      return;
    }

    var connection = context.connection;

    // the label and the strength label of the connexion follow it
    forEach((connection.labels || []).slice(), function(label) {

      // handle the case that the label parent does not exist (yet),
      // because it is being pasted / created via multi element create
      //
      // Cf. https://github.com/bpmn-io/bpmn-js/pull/1227
      if (!label.parent) {
        return;
      }

      modeling.moveShape(label, getVisibleLabelAdjustment(event, label));
    });
  });


  // keep label position on shape replace
  this.postExecute([ 'shape.replace' ], function(event) {
    logger.log({event});
    var context = event.context,
        newShape = context.newShape,
        oldShape = context.oldShape;

    var viewElement = getViewElement(newShape);

    if (viewElement
//      && isLabelExternal(viewElement)
      && isLabelExternal(newShape)
      && oldShape.label
      && newShape.label) {
      newShape.label.x = oldShape.label.x;
      newShape.label.y = oldShape.label.y;
    }
  });


  // move external label after resizing
  this.postExecute('shape.resize', function(event) {
    logger.log({event});
    var context = event.context,
        shape = context.shape,
        newBounds = context.newBounds,
        oldBounds = context.oldBounds;

    if (hasExternalLabel(shape)) {

      var label = getNameLabel(shape),
          labelMid = getMid(label),
          edges = asEdges(oldBounds);

      // get nearest border point to label as reference point
      var referencePoint = getReferencePoint(labelMid, edges);

      var delta = getReferencePointDelta(referencePoint, oldBounds, newBounds);

      modeling.moveShape(label, delta);

    }

  });

}

inherits(LabelBehavior, CommandInterceptor);

LabelBehavior.$inject = [
  'eventBus',
  'modeling',
  'archimateFactory',
  'textRenderer'
];

// helpers //////////////////////

/**
 * Save the middle of the label of an element in its view element (am:labelX, am:labelY),
 * or remove it without a visible label.
 *
 * @param {djs.model.Base} element
 */
function saveLabelMid(element) {
  saveMid(element.businessObject, getNameLabel(element), 'labelX', 'labelY');
  saveMid(element.businessObject, getStrengthLabel(element), 'strengthX', 'strengthY');
}

// a hidden label (Show Label off) keeps its place
function saveMid(viewElement, label, x, y) {
  if (label && label.parent) {
    var mid = getMid(label);

    viewElement[x] = Math.round(mid.x);
    viewElement[y] = Math.round(mid.y);
  } else {
    delete viewElement[x];
    delete viewElement[y];
  }
}

/**
 * Calculates a reference point delta relative to a new position
 * of a certain element's bounds
 *
 * @param {Point} point
 * @param {Bounds} oldBounds
 * @param {Bounds} newBounds
 *
 * @return {Delta} delta
 */
export function getReferencePointDelta(referencePoint, oldBounds, newBounds) {

  var newReferencePoint = getNewAttachPoint(referencePoint, oldBounds, newBounds);

  return roundPoint(delta(newReferencePoint, referencePoint));
}

/**
 * Generates the nearest point (reference point) for a given point
 * onto given set of lines
 *
 * @param {Array<Point, Point>} lines
 * @param {Point} point
 *
 * @param {Point}
 */
export function getReferencePoint(point, lines) {

  if (!lines.length) {
    return;
  }

  var nearestLine = getNearestLine(point, lines);

  return perpendicularFoot(point, nearestLine);
}

/**
 * Convert the given bounds to a lines array containing all edges
 *
 * @param {Bounds|Point} bounds
 *
 * @return Array<Point>
 */
export function asEdges(bounds) {
  return [
    [ // top
      {
        x: bounds.x,
        y: bounds.y
      },
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y
      }
    ],
    [ // right
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y
      },
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y + (bounds.height || 0)
      }
    ],
    [ // bottom
      {
        x: bounds.x,
        y: bounds.y + (bounds.height || 0)
      },
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y + (bounds.height || 0)
      }
    ],
    [ // left
      {
        x: bounds.x,
        y: bounds.y
      },
      {
        x: bounds.x,
        y: bounds.y + (bounds.height || 0)
      }
    ]
  ];
}

/**
 * Returns the nearest line for a given point by distance
 * @param {Point} point
 * @param Array<Point> lines
 *
 * @return Array<Point>
 */
function getNearestLine(point, lines) {

  var distances = lines.map(function(l) {
    return {
      line: l,
      distance: getDistancePointLine(point, l)
    };
  });

  var sorted = sortBy(distances, 'distance');

  return sorted[0].line;
}
