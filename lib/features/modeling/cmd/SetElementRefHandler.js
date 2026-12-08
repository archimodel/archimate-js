import { getChangedConnections } from '../UnusedConcepts';
import { getUnused } from '../../../util/UsageUtil';
import { is, getRelationships } from '../../../util/ModelUtil';
import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../../metamodel/Concept';

var TYPE_ATTRIBUTES = [ 'accessType', 'isDirected', 'modifier' ];

/**
 * Set Element Reference: the node shows another element of the same type. Its connexions
 * follow: each one shows the relationship of the same type between its new ends, an
 * existing one or a new one. With removeUnused, the old element and the old relationships
 * no view shows any more leave the model. One command: one undo.
 *
 * context: { shape, newElementRef, removeUnused, policy }
 */
export default function SetElementRefHandler(modeling, canvas) {
  this._modeling = modeling;
  this._canvas = canvas;
}

SetElementRefHandler.$inject = [ 'modeling', 'canvas' ];

SetElementRefHandler.prototype.preExecute = function(context) {
  var modeling = this._modeling,
      model = this._canvas.getRootElement().modelRef,
      shape = context.shape,
      changed = getChangedConnections(shape);

  if (context.policy) {
    modeling.setUnusedConceptsPolicy(context.policy);
  }

  context.candidates = [ shape.businessObject.elementRef ].concat(changed.map(function(connection) {
    return connection.businessObject.relationshipRef;
  })).filter(Boolean);

  modeling.replaceElementRef(shape, context.newElementRef);

  // in order: a connexion attached to another one follows it
  changed.forEach(function(connection) {
    var relationship = connection.businessObject.relationshipRef,
        source = getConceptRef(connection.source),
        target = getConceptRef(connection.target);

    if (relationship.source === source && relationship.target === target) {
      return;
    }

    var existing = getRelationships(model).filter(function(other) {
      return other.type === relationship.type && other.source === source && other.target === target &&
        TYPE_ATTRIBUTES.every(function(name) {
          return other[name] === relationship[name];
        });
    })[0];

    // no relationship given: one is created between the ends of the connexion
    modeling.replaceRelationshipRef(connection, existing);
  });
};

SetElementRefHandler.prototype.execute = function() {
  return [];
};

SetElementRefHandler.prototype.revert = function() {
  return [];
};

SetElementRefHandler.prototype.postExecute = function(context) {
  if (!context.removeUnused) {
    return;
  }

  var unused = getUnused(this._canvas.getRootElement().modelRef, context.candidates);
  var concepts = unused.elements.concat(unused.relationships);

  if (concepts.length) {
    this._modeling.removeConcepts(concepts);
  }
};

function getConceptRef(element) {
  var viewElement = element.businessObject;

  if (is(viewElement, ARCHIMATE_NODE)) {
    return viewElement.elementRef;
  }

  if (is(viewElement, ARCHIMATE_CONNECTION)) {
    return viewElement.relationshipRef;
  }
}
