import { RELATIONSHIP_JUNCTION_AND } from '../../../metamodel/Concept';

// the distance of a new junction from the end of the relationship
const JUNCTION_DISTANCE = 40;

/**
 * Insert a junction at the end of a relationship A -> B: the relationship becomes
 * A -> junction (it keeps its identifier, name and properties) and a new
 * relationship of the same type goes from the junction to B.
 */
export default function InsertJunctionHandler(modeling, elementFactory, canvas) {
  this._modeling = modeling;
  this._elementFactory = elementFactory;
  this._canvas = canvas;
}

InsertJunctionHandler.$inject = [
  'modeling',
  'elementFactory',
  'canvas'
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

  var junction = elementFactory.createShape({ type: context.junctionType || RELATIONSHIP_JUNCTION_AND });

  context.junction = modeling.createShape(junction, position, canvas.getRootElement(), { attach: true });

  // the relationship keeps its identifier: see execute
  modeling.reconnectEnd(connection, junction, position, { keepRelationshipRef: true });
};

InsertJunctionHandler.prototype.execute = function(context) {
  var connection = context.connection,
      relationship = connection.businessObject.relationshipRef;

  if (relationship) {
    context.oldRelationshipTarget = relationship.target;
    relationship.target = context.junction.businessObject.elementRef;
  }

  return [ connection ];
};

InsertJunctionHandler.prototype.revert = function(context) {
  var connection = context.connection,
      relationship = connection.businessObject.relationshipRef;

  if (relationship) {
    relationship.target = context.oldRelationshipTarget;
  }

  return [ connection ];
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
