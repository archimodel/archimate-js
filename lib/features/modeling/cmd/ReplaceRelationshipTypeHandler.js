import { remove as collectionRemove } from 'diagram-js/lib/util/Collections';

import { getRelationships } from '../../../util/ModelUtil';

import { getConceptRef, replaceRelationship } from './RelationshipRefUtil';

/**
 * Give a relationship another type (Set Relation), reversed or not.
 * The type of a moddle element is read-only: a relationship of the new type replaces
 * the old one, with its identifier, name, documentation and properties, in the model
 * and in all the views. The attribute of the old type (access type, directed, strength)
 * is dropped. A new connection, without relationship yet, gets a new one.
 */
export default function ReplaceRelationshipTypeHandler(eventBus, canvas, archimateFactory, modeling) {
  this._eventBus = eventBus;
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
  this._modeling = modeling;
}

ReplaceRelationshipTypeHandler.$inject = [
  'eventBus',
  'canvas',
  'archimateFactory',
  'modeling'
];

ReplaceRelationshipTypeHandler.prototype.preExecute = function(context) {
  var connection = context.connection;

  if (context.reverse) {
    // the relationship is replaced in execute
    this._modeling.reconnect(connection, connection.target, connection.source,
      connection.waypoints.slice().reverse(), { keepRelationshipRef: true });
  }
};

ReplaceRelationshipTypeHandler.prototype.execute = function(context) {
  var connection = context.connection,
      model = this._canvas.getRootElement().modelRef,
      oldRelationship = connection.businessObject.relationshipRef;

  context.oldRelationship = oldRelationship;
  context.oldAttrs = { type: connection.type, typeOption: connection.typeOption, name: connection.name };

  var newRelationship = context.newRelationship || this._archimateFactory.createRelationship(context.newType, oldRelationship ? {
    identifier: oldRelationship.identifier,
    name: oldRelationship.name,
    documentation: oldRelationship.documentation,
    properties: oldRelationship.properties
  } : {
    name: connection.name
  });

  context.newRelationship = newRelationship;

  newRelationship.source = getConceptRef(connection.source);
  newRelationship.target = getConceptRef(connection.target);

  if (oldRelationship) {
    replaceRelationship(model, oldRelationship, newRelationship);
  } else {
    this._archimateFactory.addRelationship(model, newRelationship);
  }

  connection.businessObject.relationshipRef = newRelationship;
  connection.type = context.newType;
  connection.name = newRelationship.name;
  delete connection.typeOption;

  this._eventBus.fire('elements.changed', { elements: [ connection ] });

  return [ connection ];
};

ReplaceRelationshipTypeHandler.prototype.revert = function(context) {
  var connection = context.connection,
      model = this._canvas.getRootElement().modelRef,
      oldRelationship = context.oldRelationship,
      oldAttrs = context.oldAttrs;

  if (oldRelationship) {
    replaceRelationship(model, context.newRelationship, oldRelationship);
    connection.businessObject.relationshipRef = oldRelationship;
  } else {
    collectionRemove(getRelationships(model), context.newRelationship);
    delete connection.businessObject.relationshipRef;
  }

  connection.type = oldAttrs.type;
  connection.name = oldAttrs.name;
  connection.typeOption = oldAttrs.typeOption;

  this._eventBus.fire('elements.changed', { elements: [ connection ] });

  return [ connection ];
};
