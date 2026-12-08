/**
 * Change an attribute of the relationship of a connection, saved in the exchange format:
 * accessType (Access), isDirected (Association) or modifier, the strength (Influence).
 * The connection keeps it as typeOption, for the rendering.
 */
export default function UpdateRelationshipAttributeHandler(eventBus) {
  this._eventBus = eventBus;
}

UpdateRelationshipAttributeHandler.$inject = [ 'eventBus' ];

UpdateRelationshipAttributeHandler.prototype.execute = function(context) {
  var connection = context.connection,
      relationship = connection.businessObject.relationshipRef;

  context.oldValue = relationship.get(context.attribute);

  setValue(connection, context.attribute, context.value);

  this._eventBus.fire('elements.changed', { elements: [ connection ] });

  return [ connection ];
};

UpdateRelationshipAttributeHandler.prototype.revert = function(context) {
  var connection = context.connection;

  setValue(connection, context.attribute, context.oldValue);

  this._eventBus.fire('elements.changed', { elements: [ connection ] });

  return [ connection ];
};

// an empty value removes the attribute
function setValue(connection, attribute, value) {
  var relationship = connection.businessObject.relationshipRef;

  if (value === undefined || value === null || value === '') {
    relationship.set(attribute, undefined);
    delete relationship[attribute];
    delete connection.typeOption;
  } else {
    relationship.set(attribute, value);
    connection.typeOption = value;
  }
}
