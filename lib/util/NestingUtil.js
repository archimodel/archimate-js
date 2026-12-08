import { is, getRelationships } from './ModelUtil';
import { isRelationshipAllowed } from './RelationshipUtil';
import {
  ARCHIMATE_NODE,
  RELATIONSHIP_ACCESS,
  RELATIONSHIP_AGGREGATION,
  RELATIONSHIP_ASSIGNMENT,
  RELATIONSHIP_COMPOSITION,
  RELATIONSHIP_REALIZATION,
  RELATIONSHIP_SPECIALIZATION
} from '../metamodel/Concept';

/**
 * The relationships a node nested in another node can show (ArchiMate 3.2, 5.1, 5.2.2, 5.4.1):
 * the structural relationships and access go from the outer element to the nested one,
 * specialization from the nested (specialized) element to the outer (generic) one.
 */
export var NESTING_RELATIONSHIPS = [
  { type: RELATIONSHIP_COMPOSITION, nestedIsSource: false },
  { type: RELATIONSHIP_AGGREGATION, nestedIsSource: false },
  { type: RELATIONSHIP_ASSIGNMENT, nestedIsSource: false },
  { type: RELATIONSHIP_REALIZATION, nestedIsSource: false },
  { type: RELATIONSHIP_ACCESS, nestedIsSource: false },
  { type: RELATIONSHIP_SPECIALIZATION, nestedIsSource: true }
];

/**
 * The element of a node of an element (not a note, not the view).
 */
export function getNestedElement(shape) {
  var node = shape && shape.businessObject;

  return is(node, ARCHIMATE_NODE) && node.elementRef || null;
}

/**
 * The relationships allowed by the metamodel that nesting `nested` in `outer` can show,
 * with their source and target elements.
 *
 * @return {Array<{ type: string, source: ModdleElement, target: ModdleElement }>}
 */
export function getAllowedNestingRelationships(outer, nested) {
  var outerElement = getNestedElement(outer),
      nestedElement = getNestedElement(nested);

  if (!outerElement || !nestedElement) {
    return [];
  }

  return NESTING_RELATIONSHIPS.filter(function(option) {
    return option.nestedIsSource ?
      isRelationshipAllowed(nested.type, outer.type, option.type) :
      isRelationshipAllowed(outer.type, nested.type, option.type);
  }).map(function(option) {
    return {
      type: option.type,
      source: option.nestedIsSource ? nestedElement : outerElement,
      target: option.nestedIsSource ? outerElement : nestedElement
    };
  });
}

/**
 * The relationships of the model that nesting `nested` in `outer` shows: of a nesting type,
 * in the direction of nesting.
 *
 * @return {Array<ModdleElement>}
 */
export function getNestingRelationships(model, outer, nested) {
  var outerElement = getNestedElement(outer),
      nestedElement = getNestedElement(nested);

  if (!outerElement || !nestedElement) {
    return [];
  }

  return getRelationships(model).filter(function(relationship) {
    return NESTING_RELATIONSHIPS.some(function(option) {
      var source = option.nestedIsSource ? nestedElement : outerElement,
          target = option.nestedIsSource ? outerElement : nestedElement;

      return relationship.type === option.type && relationship.source === source && relationship.target === target;
    });
  });
}
