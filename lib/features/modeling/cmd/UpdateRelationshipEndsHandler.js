import { getConceptRef } from './RelationshipRefUtil';

/**
 * Update the source and the target of the relationship of a connection from the ends
 * of the connection, e.g. after a reconnection: the relationship keeps its identifier.
 */
export default function UpdateRelationshipEndsHandler(eventBus) {
  this._eventBus = eventBus;
}

UpdateRelationshipEndsHandler.$inject = [ 'eventBus' ];

UpdateRelationshipEndsHandler.prototype.execute = function(context) {
  var connection = context.connection,
      relationship = connection.businessObject.relationshipRef;

  context.oldSource = relationship.source;
  context.oldTarget = relationship.target;

  relationship.source = getConceptRef(connection.source);
  relationship.target = getConceptRef(connection.target);

  return [ connection ];
};

UpdateRelationshipEndsHandler.prototype.revert = function(context) {
  var relationship = context.connection.businessObject.relationshipRef;

  relationship.source = context.oldSource;
  relationship.target = context.oldTarget;

  return [ context.connection ];
};
