import { is, getRelationships, getViews } from '../../../util/ModelUtil';
import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../../metamodel/Concept';

/**
 * The concept of the model shown by a shape or a connection: its element or its relationship.
 *
 * @param {djs.model.Base} element
 *
 * @return {ModdleElement}
 */
export function getConceptRef(element) {
  var viewElement = element.businessObject;

  if (is(viewElement, ARCHIMATE_NODE)) {
    return viewElement.elementRef;
  }

  if (is(viewElement, ARCHIMATE_CONNECTION)) {
    return viewElement.relationshipRef;
  }
}

/**
 * Whether a relationship is shown by a connection of a view, other than the given one.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} relationship
 * @param {ModdleElement} viewConnection the connection to ignore
 *
 * @return {boolean}
 */
export function isShownElsewhere(model, relationship, viewConnection) {
  return getViews(model).some(function(view) {
    return (view.connection || []).some(function(connection) {
      return connection !== viewConnection && connection.relationshipRef === relationship;
    });
  });
}

/**
 * Replace a relationship by another one in the model: in <relationships>, as source or
 * target of the other relationships, as relationshipRef of the connections of all the views.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} oldRelationship
 * @param {ModdleElement} newRelationship
 */
export function replaceRelationship(model, oldRelationship, newRelationship) {
  var relationships = getRelationships(model),
      index = relationships.indexOf(oldRelationship);

  if (index !== -1) {
    relationships[index] = newRelationship;
    newRelationship.$parent = oldRelationship.$parent;
  }

  relationships.forEach(function(relationship) {
    if (relationship.source === oldRelationship) {
      relationship.source = newRelationship;
    }

    if (relationship.target === oldRelationship) {
      relationship.target = newRelationship;
    }
  });

  getViews(model).forEach(function(view) {
    (view.connection || []).forEach(function(connection) {
      if (connection.relationshipRef === oldRelationship) {
        connection.relationshipRef = newRelationship;
      }
    });
  });
}
