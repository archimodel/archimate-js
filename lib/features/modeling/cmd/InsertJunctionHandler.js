import { remove as collectionRemove } from 'diagram-js/lib/util/Collections';

import { RELATIONSHIP_JUNCTION_OR } from '../../../metamodel/Concept';
import { getRelationships } from '../../../util/ModelUtil';

import { isShownElsewhere } from './RelationshipRefUtil';

// the attributes of relationship types, copied to the new relationships
const TYPE_ATTRIBUTES = [ 'accessType', 'isDirected', 'modifier' ];

// the distance of a new junction from the end of the relationship
const JUNCTION_DISTANCE = 40;

/**
 * Insert a junction at the end of a relationship A -> B: A -> junction -> B.
 * If another view shows A -> B, the relationship stays in the model and the connection
 * gets a new relationship A -> junction. Otherwise the relationship becomes
 * A -> junction (it keeps its identifier, name and properties).
 * A new relationship of the same type goes from the junction to B.
 */
export default function InsertJunctionHandler(modeling, elementFactory, canvas, archimateFactory) {
  this._modeling = modeling;
  this._elementFactory = elementFactory;
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
}

InsertJunctionHandler.$inject = [
  'modeling',
  'elementFactory',
  'canvas',
  'archimateFactory'
];

InsertJunctionHandler.prototype.preExecute = function(context) {
  var modeling = this._modeling,
      elementFactory = this._elementFactory,
      canvas = this._canvas;

  var connection = context.connection,
      waypoints = connection.waypoints,
      end = waypoints[waypoints.length - 1];

  context.oldTarget = connection.target;
  context.end = { x: end.x, y: end.y };

  var position = getJunctionPosition(waypoints[waypoints.length - 2], end);

  var junction = elementFactory.createShape({ type: context.junctionType || RELATIONSHIP_JUNCTION_OR });

  context.junction = modeling.createShape(junction, position, canvas.getRootElement(), { attach: true });

  // the relationship keeps its identifier: see execute
  modeling.reconnectEnd(connection, junction, position, { keepRelationshipRef: true });
};

InsertJunctionHandler.prototype.execute = function(context) {
  var connection = context.connection,
      viewConnection = connection.businessObject,
      relationship = viewConnection.relationshipRef,
      model = this._canvas.getRootElement().modelRef,
      junctionElement = context.junction.businessObject.elementRef;

  if (!relationship) {
    return [ connection ];
  }

  context.oldRelationship = relationship;

  // A -> B is shown in another view: it stays, the connection gets A -> junction
  if (context.newRelationship || isShownElsewhere(model, relationship, viewConnection)) {
    var newRelationship = context.newRelationship || this._createRelationship(relationship);

    newRelationship.source = relationship.source;
    newRelationship.target = junctionElement;

    this._archimateFactory.addRelationship(model, newRelationship);
    viewConnection.relationshipRef = newRelationship;

    context.newRelationship = newRelationship;
  } else {
    context.oldRelationshipTarget = relationship.target;
    relationship.target = junctionElement;
  }

  return [ connection ];
};

InsertJunctionHandler.prototype.revert = function(context) {
  var connection = context.connection,
      relationship = context.oldRelationship;

  if (!relationship) {
    return [ connection ];
  }

  if (context.newRelationship) {
    collectionRemove(getRelationships(this._canvas.getRootElement().modelRef), context.newRelationship);
    connection.businessObject.relationshipRef = relationship;
  } else {
    relationship.target = context.oldRelationshipTarget;
  }

  return [ connection ];
};

/**
 * A relationship of the same type, with the same attribute of its type (e.g. access type).
 */
InsertJunctionHandler.prototype._createRelationship = function(relationship) {
  var attrs = {};

  TYPE_ATTRIBUTES.forEach(function(name) {
    if (relationship[name] !== undefined) {
      attrs[name] = relationship[name];
    }
  });

  return this._archimateFactory.createRelationship(relationship.type, attrs);
};

InsertJunctionHandler.prototype.postExecute = function(context) {
  var modeling = this._modeling;

  var connection = context.connection,
      junction = context.junction;

  context.newConnection = modeling.connect(junction, context.oldTarget, {
    type: connection.type,
    typeOption: connection.typeOption
  }, {
    connectionStart: getCenter(junction),
    connectionEnd: context.end
  });
};

// helpers //////////////////////

/**
 * The center of the junction: on the last segment of the relationship,
 * near its end, or in the middle of a short segment.
 */
function getJunctionPosition(before, end) {
  var dx = end.x - before.x,
      dy = end.y - before.y,
      length = Math.sqrt(dx * dx + dy * dy);

  if (!length) {
    return { x: Math.round(end.x), y: Math.round(end.y) };
  }

  var distance = Math.min(JUNCTION_DISTANCE, length / 2);

  return {
    x: Math.round(end.x - dx / length * distance),
    y: Math.round(end.y - dy / length * distance)
  };
}

function getCenter(shape) {
  return {
    x: shape.x + shape.width / 2,
    y: shape.y + shape.height / 2
  };
}
