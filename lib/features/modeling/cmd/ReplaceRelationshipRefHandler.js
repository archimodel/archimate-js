import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE, RELATIONSHIP_ACCESS, RELATIONSHIP_ASSOCIATION, RELATIONSHIP_INFLUENCE } from "../../../metamodel/Concept";
import { logger } from "../../../util/Logger";
import { CONNECTION_RELATIONSHIP, is, getRelationships } from "../../../util/ModelUtil";
import { remove as collectionRemove } from 'diagram-js/lib/util/Collections';

export default function ReplaceRelationshipRefHandler(eventBus, canvas, archimateFactory, modeling) {
  this._eventBus = eventBus;
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
  this._modeling = modeling;
}

ReplaceRelationshipRefHandler.$inject = [
  'eventBus',
  'canvas',
  'archimateFactory',
  'modeling'
];

ReplaceRelationshipRefHandler.prototype.preExecute = function(context) {
  var connection = context.connection;

  // an existing relationship in the other direction: the connection is reversed first
  if (context.reverse) {
    this._modeling.reconnect(connection, connection.target, connection.source,
      connection.waypoints.slice().reverse(), { keepRelationshipRef: true });
  }
};

ReplaceRelationshipRefHandler.prototype.execute = function(context) {
  logger.log(context);

  var connection = context.connection,
    newRelationshipRef = context.newRelationshipRef,
    oldRelationshipRef = context.oldRelationshipRef || connection.businessObject.relationshipRef,
    source = connection.source,
    target = connection.target,
    elements = [];

  var eventBus = this._eventBus,
    canvas = this._canvas,
    archimateFactory = this._archimateFactory;

  if (connection.businessObject.type === CONNECTION_RELATIONSHIP) {

    // what revert restores
    context.oldConnectionAttrs = {
      type: connection.type,
      name: connection.name,
      typeOption: connection.typeOption
    };

    if (!newRelationshipRef) {
        newRelationshipRef = context.createdRelationshipRef || archimateFactory.createRelationship(connection.type, { name: connection.name });
        archimateFactory.addRelationship(canvas._rootElement.modelRef, newRelationshipRef);
        context.createdRelationshipRef = newRelationshipRef;

      if (connection.type === RELATIONSHIP_INFLUENCE) {
        newRelationshipRef.modifier = connection.typeOption;
      }

      if (connection.type === RELATIONSHIP_ACCESS) {
        newRelationshipRef.accessType = connection.typeOption;
      } 
    
      if (connection.type === RELATIONSHIP_ASSOCIATION) {
        newRelationshipRef.isDirected = connection.typeOption;
      }

      if (is(source.businessObject, ARCHIMATE_NODE)) {
        newRelationshipRef.source = source.businessObject.elementRef;
      }
      if (is(source.businessObject, ARCHIMATE_CONNECTION)) {
        newRelationshipRef.source = source.businessObject.relationshipRef;
      }
      if (is(target.businessObject, ARCHIMATE_NODE)) {
        newRelationshipRef.target = target.businessObject.elementRef;
      }
      if (is(target.businessObject, ARCHIMATE_CONNECTION)) {
        newRelationshipRef.target = target.businessObject.relationshipRef;
      }
    }

    connection.name = newRelationshipRef.name;

    var type = newRelationshipRef.type;
    connection.type = type;
    delete connection.typeOption;
  
    if (type === RELATIONSHIP_INFLUENCE) {
      connection.typeOption = newRelationshipRef.modifier;
    }

    if (type === RELATIONSHIP_ACCESS) {
      connection.typeOption = newRelationshipRef.accessType;
    }

    if (type === RELATIONSHIP_ASSOCIATION) {
      connection.typeOption = newRelationshipRef.isDirected;
    }

    connection.businessObject.relationshipRef = newRelationshipRef;

    context.oldRelationshipRef = oldRelationshipRef;

    elements.push(connection);

    eventBus.fire('elements.changed', { elements });
    return elements;

  }

};

ReplaceRelationshipRefHandler.prototype.revert = function(context) {
  var connection = context.connection,
    oldConnectionAttrs = context.oldConnectionAttrs,
    createdRelationshipRef = context.createdRelationshipRef;

  if (!oldConnectionAttrs) {
    return [];
  }

  // remove the relationship created by execute
  if (createdRelationshipRef) {
    collectionRemove(getRelationships(this._canvas.getRootElement().modelRef), createdRelationshipRef);
  }

  connection.businessObject.relationshipRef = context.oldRelationshipRef;
  connection.type = oldConnectionAttrs.type;
  connection.name = oldConnectionAttrs.name;
  connection.typeOption = oldConnectionAttrs.typeOption;

  this._eventBus.fire('elements.changed', { elements: [ connection ] });

  return [ connection ];
};
