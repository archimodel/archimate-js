/**
 * Reverse a relationship: A -> B becomes B -> A, same type, same identifier,
 * name and properties. The view connection keeps its bendpoints, reversed.
 */
export default function ReverseRelationshipHandler(modeling) {
  this._modeling = modeling;
}

ReverseRelationshipHandler.$inject = [ 'modeling' ];

ReverseRelationshipHandler.prototype.preExecute = function(context) {
  var connection = context.connection;

  // the relationship keeps its identifier: see execute
  this._modeling.reconnect(connection, connection.target, connection.source,
    connection.waypoints.slice().reverse(), { keepRelationshipRef: true });
};

ReverseRelationshipHandler.prototype.execute = function(context) {
  swap(context.connection.businessObject.relationshipRef);

  return [ context.connection ];
};

ReverseRelationshipHandler.prototype.revert = function(context) {
  swap(context.connection.businessObject.relationshipRef);

  return [ context.connection ];
};

function swap(relationship) {
  if (relationship) {
    var source = relationship.source;
    relationship.source = relationship.target;
    relationship.target = source;
  }
}
