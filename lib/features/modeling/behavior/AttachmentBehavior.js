import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';
import { getMid } from 'diagram-js/lib/layout/LayoutUtil';
import { logger } from '../../../util/Logger';
import { NOTE, is, isAny, getChildNodes, getRelationships } from '../../../util/ModelUtil';
import { getExistingRelationships } from '../../../util/RelationshipUtil';
import { ARCHIMATE_NODE, ARCHIMATE_VIEW } from '../../../metamodel/Concept';
import { add as collectionAdd, remove as collectionRemove } from 'diagram-js/lib/util/Collections';


var LOW_PRIORITY = 500;

// create nested elements relationship if needed
export default function AttachmentBehavior(injector, canvas, modeling) {

  injector.invoke(CommandInterceptor, this);

  this._modeling = modeling;
  this._canvas = canvas;

  var self = this;

  function updateNodes(event) {
    logger.log('updateAttachment(event)');
    logger.log(event);

    var shape = event.context.shape,
      newHost = event.context.newHost,
      oldHost = event.context.oldHost;

    if (!isAny(shape.businessObject, [ARCHIMATE_NODE])) {
      return;
    }

    // the place among its siblings is the drawing order: undo puts the node back there
    event.context.oldNodeIndex = self.updateNodes(shape, newHost, oldHost);
  }

  function reverteUpdateNodes(event) {
    logger.log('revertUpdateAttachment(event)');
    logger.log(event);

    var shape = event.context.shape,
      newHost = event.context.oldHost,
      oldHost = event.context.newHost;


    if (!isAny(shape.businessObject, [ARCHIMATE_NODE])) {
      return;
    }

    self.updateNodes(shape, newHost, oldHost, event.context.oldNodeIndex);
  }

  function updateConnections(event) {
    logger.log('updateConnections(event)');
    logger.log(event);

    var shape = event.context.shape,
      newHost = event.context.newHost,
      oldHost = event.context.oldHost;

    self.updateConnections(shape, newHost, oldHost);
  }

  this.executed([ 'element.updateAttachment' ], updateNodes);

  this.reverted([ 'element.updateAttachment' ], reverteUpdateNodes);

  this.postExecuted([ 'element.updateAttachment' ], updateConnections);

  // moved without a host (with other shapes, or by the keyboard), diagram-js detaches
  // a node: it stays in the view, its host as for the nodes read from the XML
  this.postExecuted('elements.move', LOW_PRIORITY, function(event) {
    var root = canvas.getRootElement();

    event.context.shapes.forEach(function(shape) {
      if (!shape.host && shape.parent === root && is(shape.businessObject, ARCHIMATE_NODE)) {
        modeling.updateAttachment(shape, root);
      }
    });
  });

}

inherits(AttachmentBehavior, CommandInterceptor);

AttachmentBehavior.$inject = [
  'injector',
  'canvas',
  'modeling'
]; 

// implementation //////////////////////

/**
 * Move a node from the nodes of its old host to the nodes of its new one.
 *
 * @param {djs.model.Shape} shape
 * @param {djs.model.Base} [newHost]
 * @param {djs.model.Base} [oldHost]
 * @param {number} [index] the place in the nodes of the new host, at the end by default
 *
 * @return {number} the place the node had in the nodes of its old host, -1 if none
 */
AttachmentBehavior.prototype.updateNodes = function(shape, newHost, oldHost, index) {

  var node = shape.businessObject,
      oldIndex = -1;

  node.$parent = shape.host && shape.host.businessObject;

  // a node belongs to the nodes of its parent node or of the view
  if (oldHost && isAny(oldHost.businessObject, [ ARCHIMATE_NODE, ARCHIMATE_VIEW ])) {
    oldIndex = collectionRemove(oldHost.businessObject.node, node);
  }

  if (newHost && isAny(newHost.businessObject, [ ARCHIMATE_NODE, ARCHIMATE_VIEW ])) {
    collectionAdd(getChildNodes(newHost.businessObject), node, index);
  }

  return oldIndex;
};

AttachmentBehavior.prototype.updateConnections = function(shape, newHost, oldHost) {

  var modeling = this._modeling,
    canvas = this._canvas;

  if (!oldHost || !newHost) {
    return;
  }

  if (shape.type !== NOTE) { 
    var relationships = getRelationships(canvas._rootElement.modelRef);

    var allRelationships = [];
    // chek if there is nested relationship from shape to oldHost and create connection
    var existingRelationships = getExistingRelationships(shape, oldHost, relationships);
    for (const relationship of existingRelationships) {
      allRelationships.push( {relationshipRef: relationship, source: shape, target: oldHost});
    }

    // chek if there is nested relationship from oldHost to shape
    existingRelationships = getExistingRelationships(oldHost, shape, relationships);
    for (const relationship of existingRelationships) {
      allRelationships.push( {relationshipRef: relationship, source: oldHost, target: shape});
    }

    // create all connections
    createConnections(modeling, allRelationships);

  }
  // check if there is connection between shape to newHost and delete connection
  // keep relationship in relationshsipsNode

  var removeConnections = [];
  for (const connection of shape.incoming) {
    logger.log(connection);
    if (connection.source.id === newHost.id) {
      logger.log('delete incoming connection from newHost to shape');
      removeConnections.push(connection);
    }
  }

  for (const connection of shape.outgoing) {
    logger.log(connection);
    if (connection.target.id === newHost.id) {
      logger.log('delete outgoing connection from shape to newHost');
      removeConnections.push(connection);
    }
  }

  // the nesting shows the relationship: it stays in the model
  removeConnections.forEach(function(connection) {
    modeling.removeConnection(connection, { keepRelationship: true });
  });

};


function addStep(point, step) {
  return {
    x: point.x + step,
    y: point.y + step
  }
}

function createConnections(modeling, allRelationships) {

  if (allRelationships.length !== 0) {
    // if true, render all connections between source and target
    var step = 10,
      newStep = 0;

    for (const relationship of allRelationships) {

      var source = relationship.source,
        target = relationship.target;

      var hints = {
        connectionStart: addStep(getMid(source), newStep),
        connectionEnd: addStep(getMid(target), newStep),

        // the connexion shows the relationship the nesting showed: not a new one
        keepRelationshipRef: true
      };

      newStep = newStep + step;

      var attrs = {
        type: relationship.relationshipRef.type,
        relationshipRef: relationship.relationshipRef
      };

      modeling.createConnection(source, target, attrs, source.parent, hints);

    }
  }
}
