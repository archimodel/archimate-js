import {
  ARCHIMATE_CONCEPT,
  ARCHIMATE_CONNECTION,
  ARCHIMATE_MODEL,
  ARCHIMATE_NODE,
  ARCHIMATE_RELATIONSHIP,
  ARCHIMATE_VIEW
} from '../metamodel/Concept';

import {
  getElements,
  getRelationships,
  getTypeName,
  getViews,
  is,
  isAny,
  VIEW
} from './ModelUtil';

/**
 * The object of the model behind a diagram element: the element of a node, the relationship
 * of a connexion, or the view itself. Nothing for a note and its connexions.
 *
 * @param {djs.model.Base} element
 *
 * @return {ModdleElement|undefined}
 */
export function getConcept(element) {
  var target = element && (element.labelTarget || element),
      businessObject = target && target.businessObject;

  if (is(businessObject, ARCHIMATE_NODE)) {
    return businessObject.elementRef;
  }

  if (is(businessObject, ARCHIMATE_CONNECTION)) {
    return businessObject.relationshipRef;
  }

  if (isAny(businessObject, [ ARCHIMATE_VIEW, ARCHIMATE_CONCEPT, ARCHIMATE_MODEL ])) {
    return businessObject;
  }
}

/**
 * The nodes or connexions of the open views (the current one and the others) that show an
 * element or a relationship.
 *
 * @param {ElementRegistry} elementRegistry
 * @param {ModdleElement} concept
 *
 * @return {Array<djs.model.Base>}
 */
export function getDrawnElements(elementRegistry, concept) {
  return elementRegistry.filter(function(element) {
    var viewElement = element.businessObject;

    return !element.labelTarget && isAny(viewElement, [ ARCHIMATE_NODE, ARCHIMATE_CONNECTION ]) &&
      getConcept(element) === concept;
  });
}

/**
 * @param {ModdleElement} model
 * @param {ModdleElement} concept a view, an element or a relationship
 *
 * @return {boolean}
 */
export function isInModel(model, concept) {
  return [ getElements(model), getRelationships(model), getViews(model) ].some(function(list) {
    return list.indexOf(concept) !== -1;
  });
}

/**
 * An object in a list: its name, or its type without a name. A relationship also shows its
 * ends: "name [source -> target]".
 *
 * @param {ModdleElement} concept a view, an element or a relationship
 *
 * @return {string}
 */
export function getConceptLabel(concept) {
  var label = getNameOrType(concept);

  return is(concept, ARCHIMATE_RELATIONSHIP) ?
    label + ' [' + getNameOrType(concept.source) + ' -> ' + getNameOrType(concept.target) + ']' :
    label;
}

/**
 * @param {ModdleElement} [concept] the model, a view, an element or a relationship; the end of
 *   a relationship may be missing
 *
 * @return {string} its name, or its type without a name
 */
export function getNameOrType(concept) {
  if (!concept) {
    return '?';
  }

  if (is(concept, ARCHIMATE_MODEL)) {
    return concept.name && concept.name.trim() || 'Model';
  }

  return concept.name && concept.name.trim() ||
    getTypeName(is(concept, ARCHIMATE_VIEW) ? VIEW : concept.type) || '';
}
