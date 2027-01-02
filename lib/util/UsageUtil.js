import { is, getViews, getRelationships } from './ModelUtil';
import { ARCHIMATE_NODE, ARCHIMATE_RELATIONSHIP } from '../metamodel/Concept';

/**
 * Whether a view shows an element or a relationship of the model, and which ones
 * a change leaves shown nowhere (unused).
 *
 * `excluded`: the nodes and connexions of the views (moddle objects) to ignore,
 * e.g. the ones being removed.
 */

/**
 * Whether a node of a view shows the element.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} element
 * @param {Set<ModdleElement>} [excluded]
 *
 * @return {boolean}
 */
export function isElementShown(model, element, excluded) {
  return getViews(model).some(function(view) {
    return isElementInView(view, element, excluded);
  });
}

/**
 * Whether a view shows the relationship: by a connexion, or by a node nested in a node,
 * one showing its source, the other its target.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} relationship
 * @param {Set<ModdleElement>} [excluded]
 *
 * @return {boolean}
 */
export function isRelationshipShown(model, relationship, excluded) {
  return getViews(model).some(function(view) {
    return isRelationshipInView(view, relationship, excluded);
  });
}

/**
 * The views that show an element or a relationship.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} concept
 *
 * @return {Array<ModdleElement>}
 */
export function getViewsShowing(model, concept) {
  var isInView = is(concept, ARCHIMATE_RELATIONSHIP) ? isRelationshipInView : isElementInView;

  return getViews(model).filter(function(view) {
    return isInView(view, concept);
  });
}

/**
 * The elements and relationships shown in at least one view, as isElementShown and
 * isRelationshipShown tell for one of them, in a single reading of the views.
 *
 * @param {ModdleElement} model
 *
 * @return {Set<ModdleElement>}
 */
export function getShownConcepts(model) {
  var shown = new Set(),

      // the elements of the nodes nested in a node of each element
      nested = new Map();

  function isNested(outer, inner) {
    return nested.has(outer) && nested.get(outer).has(inner);
  }

  getViews(model).forEach(function(view) {
    someNode(view, null, function(node, parent) {
      var ref = node.elementRef,
          parentRef = parent && parent.elementRef;

      if (ref) {
        shown.add(ref);
      }

      if (ref && parentRef) {
        nested.set(parentRef, (nested.get(parentRef) || new Set()).add(ref));
      }
    });

    (view.connection || []).forEach(function(connection) {
      if (connection.relationshipRef) {
        shown.add(connection.relationshipRef);
      }
    });
  });

  getRelationships(model).forEach(function(relationship) {
    var source = relationship.source,
        target = relationship.target;

    if (isNested(source, target) || isNested(target, source)) {
      shown.add(relationship);
    }
  });

  return shown;
}

/**
 * The elements and relationships left shown nowhere when the given nodes and connexions
 * of the views are gone, with the relationships that start or end on them.
 *
 * @param {ModdleElement} model
 * @param {Array<ModdleElement>} candidates elements and relationships that may be left unused
 * @param {Set<ModdleElement>} excluded the nodes and connexions that are gone
 *
 * @return {{ elements: Array<ModdleElement>, relationships: Array<ModdleElement> }}
 */
export function getUnused(model, candidates, excluded) {
  var elements = [],
      relationships = [],
      relationshipList = getRelationships(model);

  candidates.forEach(function(concept) {
    var isRelationship = relationshipList.indexOf(concept) !== -1,
        list = isRelationship ? relationships : elements;

    if (list.indexOf(concept) !== -1) {
      return;
    }

    var shown = isRelationship ?
      isRelationshipShown(model, concept, excluded) :
      isElementShown(model, concept, excluded);

    if (!shown) {
      list.push(concept);
    }
  });

  // the relationships of an unused concept go with it
  var added = true;

  while (added) {
    added = false;

    relationshipList.forEach(function(relationship) {
      if (relationships.indexOf(relationship) !== -1) {
        return;
      }

      var ends = [ relationship.source, relationship.target ];

      if (ends.some(function(end) {
        return elements.indexOf(end) !== -1 || relationships.indexOf(end) !== -1;
      })) {
        relationships.push(relationship);
        added = true;
      }
    });
  }

  return { elements: elements, relationships: relationships };
}

/**
 * The nodes of all the views, the nested ones included.
 *
 * @param {ModdleElement} model
 *
 * @return {Array<ModdleElement>}
 */
export function getNodes(model) {
  var nodes = [];

  getViews(model).forEach(function(view) {
    someNode(view, null, function(node) {
      nodes.push(node);
    });
  });

  return nodes;
}

function isElementInView(view, element, excluded) {
  return someNode(view, excluded, function(node) {
    return node.elementRef === element;
  });
}

function isRelationshipInView(view, relationship, excluded) {
  return (view.connection || []).some(function(connection) {
    return !isExcluded(connection, excluded) && connection.relationshipRef === relationship;
  }) || someNode(view, excluded, function(node, parent) {
    var ref = node.elementRef,
        parentRef = parent && parent.elementRef;

    return !!parentRef && (
      (parentRef === relationship.source && ref === relationship.target) ||
      (parentRef === relationship.target && ref === relationship.source));
  });
}

function isExcluded(viewElement, excluded) {
  return !!excluded && excluded.has(viewElement);
}

function someNode(container, excluded, fn) {
  // an excluded node shows nothing, the nodes nested in it are still looked at
  var parent = is(container, ARCHIMATE_NODE) && !isExcluded(container, excluded) ? container : null;

  return (container.node || []).some(function(node) {
    return (!isExcluded(node, excluded) && fn(node, parent)) || someNode(node, excluded, fn);
  });
}
