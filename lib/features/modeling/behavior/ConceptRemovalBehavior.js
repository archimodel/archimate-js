import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { is, getViews } from '../../../util/ModelUtil';
import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../../metamodel/Concept';

/**
 * An element or a relationship lives as long as a view shows it: when its last node
 * or its last connexion is removed, it is removed from the model, with its relationships.
 *
 * A connexion removed with { keepRelationship: true } keeps its relationship: a nested
 * node shows the relationship with its parent without a connexion.
 */
export default function ConceptRemovalBehavior(eventBus, canvas, modeling) {

  CommandInterceptor.call(this, eventBus);

  function getModel() {
    return canvas.getRootElement().modelRef;
  }

  this.postExecute('shape.delete', function(event) {
    var node = event.context.shape.businessObject,
        element = is(node, ARCHIMATE_NODE) && node.elementRef;

    if (element && !isElementShown(getModel(), element)) {
      modeling.removeConcepts([ element ]);
    }
  });

  this.postExecute('connection.delete', function(event) {
    var context = event.context,
        viewConnection = context.connection.businessObject,
        relationship = is(viewConnection, ARCHIMATE_CONNECTION) && viewConnection.relationshipRef;

    if (!relationship || (context.hints && context.hints.keepRelationship)) {
      return;
    }

    if (!isRelationshipShown(getModel(), relationship)) {
      modeling.removeConcepts([ relationship ]);
    }
  });
}

inherits(ConceptRemovalBehavior, CommandInterceptor);

ConceptRemovalBehavior.$inject = [
  'eventBus',
  'canvas',
  'modeling'
];

/**
 * Whether a node of a view shows the element.
 */
export function isElementShown(model, element) {
  return getViews(model).some(function(view) {
    return someNode(view, function(node) {
      return node.elementRef === element;
    });
  });
}

/**
 * Whether a view shows the relationship: by a connexion, or by a node nested in a node,
 * one showing its source, the other its target.
 */
export function isRelationshipShown(model, relationship) {
  return getViews(model).some(function(view) {
    return (view.connection || []).some(function(connection) {
      return connection.relationshipRef === relationship;
    }) || someNode(view, function(node, parent) {
      var ref = node.elementRef,
          parentRef = parent && parent.elementRef;

      return parentRef && (
        (parentRef === relationship.source && ref === relationship.target) ||
        (parentRef === relationship.target && ref === relationship.source));
    });
  });
}

function someNode(container, fn) {
  return (container.node || []).some(function(node) {
    return fn(node, is(container, ARCHIMATE_NODE) ? container : null) || someNode(node, fn);
  });
}
