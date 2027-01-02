import { getConcept } from './ConceptUtil';
import { getConceptProperties, getElements, getPropertyValues, getRelationships } from './ModelUtil';

/**
 * The specializations of a model (am:specializations, ArchiMate 3.2, 14.2): each one has a name, the
 * type of the elements or relationships it specializes, an image, and properties. A locked value is
 * the same on all its elements or relationships; another one is only the value they start with.
 *
 * An element or a relationship refers to its specializations (am:specializationRefs). The panels give
 * one, a file can have several.
 */

/**
 * @param {ModdleElement} model
 *
 * @return {Array<ModdleElement>}
 */
export function getSpecializations(model) {
  return model && model.specializations && model.specializations.specialization || [];
}

/**
 * @param {ModdleElement} [concept] an element or a relationship
 *
 * @return {Array<ModdleElement>}
 */
export function getConceptSpecializations(concept) {
  return concept && concept.specializationRefs || [];
}

/**
 * The elements and relationships of a specialization.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} specialization
 *
 * @return {Array<ModdleElement>}
 */
export function getSpecializedConcepts(model, specialization) {
  return getElements(model).concat(getRelationships(model)).filter(function(concept) {
    return getConceptSpecializations(concept).includes(specialization);
  });
}

/**
 * The image of an element, from its specializations.
 *
 * @param {ModdleElement} [concept]
 *
 * @return {ModdleElement|undefined}
 */
export function getSpecializationImage(concept) {
  return getConceptSpecializations(concept).map(function(specialization) {
    return specialization.imageRef;
  }).find(Boolean);
}

/**
 * Whether a node or a connexion shows the specialization of its element or relationship
 * (am:showSpecialization, true by default).
 *
 * @param {djs.model.Base} element
 *
 * @return {boolean}
 */
export function isSpecializationShown(element) {
  return !element.businessObject || element.businessObject.showSpecialization !== false;
}

/**
 * A text with the specialization above it: «Microservice», in the notation of ArchiMate.
 *
 * @param {djs.model.Base} element a node or a connexion (or its label)
 * @param {string} [text] its name or its label
 *
 * @return {string}
 */
export function addSpecialization(element, text) {
  element = element.labelTarget || element;

  var names = isSpecializationShown(element) ? getConceptSpecializations(getConcept(element)).map(function(specialization) {
    return specialization.name;
  }) : [];

  return (names.length ? [ '«' + names.join(', ') + '»' ] : []).concat(text || []).join('\n');
}

/**
 * @param {ModdleElement} specialization
 *
 * @return {Array<{ id: string, name: string, type: string, format: string|undefined, values: Array<string>, locked: boolean }>}
 */
export function getSpecializationProperties(specialization) {
  var properties = specialization.properties && specialization.properties.property || [];

  return getPropertyValues(specialization).map(function(property) {
    return Object.assign({}, property, {
      locked: properties.some(function(other) {
        return other.locked && other.propertyDefinitionRef && other.propertyDefinitionRef.name === property.name;
      })
    });
  });
}

/**
 * The properties that the specializations of an element or a relationship lock.
 *
 * @param {ModdleElement} concept
 *
 * @return {Map<string, { values: Array<string>, specialization: ModdleElement }>} by name
 */
export function getLockedProperties(concept) {
  var locked = new Map();

  getConceptSpecializations(concept).forEach(function(specialization) {
    getSpecializationProperties(specialization).forEach(function(property) {
      if (property.locked && !locked.has(property.name)) {
        locked.set(property.name, { values: property.values, specialization: specialization });
      }
    });
  });

  return locked;
}

/**
 * Properties with the locked values in place of the other ones.
 *
 * @param {Array<{ name: string, value: string }>} properties
 * @param {Map<string, { values: Array<string> }>} locked see getLockedProperties
 *
 * @return {Array<{ name: string, value: string }>}
 */
export function applyLockedProperties(properties, locked) {
  var names = new Set(),
      result = [];

  function add(name) {
    if (!names.has(name)) {
      names.add(name);
      result.push(...toPairs(name, locked.get(name).values));
    }
  }

  // at the same place
  properties.forEach(function(property) {
    if (locked.has(property.name)) {
      add(property.name);
    } else {
      result.push(property);
    }
  });

  locked.forEach(function(_, name) {
    add(name);
  });

  return result;
}

/**
 * The properties of an element or a relationship, and the ones of a specialization that it does not have.
 *
 * @param {ModdleElement} concept
 * @param {Array<{ name: string, values: Array<string> }>} properties of the specialization
 *
 * @return {Array<{ name: string, value: string }>}
 */
export function addMissingProperties(concept, properties) {
  var own = getConceptProperties(concept);

  return own.concat(properties.filter(function(property) {
    return !own.some(function(other) {
      return other.name === property.name;
    });
  }).flatMap(function(property) {
    return toPairs(property.name, property.values);
  }));
}

/**
 * The values that locked ones replace, to warn the user.
 *
 * @param {Array<ModdleElement>} concepts
 * @param {Array<{ name: string, values: Array<string>, locked: boolean }>} properties of the specialization
 *
 * @return {Array<{ concept: ModdleElement, name: string, oldValues: Array<string>, values: Array<string> }>}
 */
export function getReplacedValues(concepts, properties) {
  return concepts.flatMap(function(concept) {
    return getPropertyValues(concept).flatMap(function(own) {
      var property = properties.find(function(other) {
        return other.locked && other.name === own.name;
      });

      return property && own.values.some(Boolean) && own.values.join('\n') !== property.values.join('\n') ?
        [ { concept: concept, name: own.name, oldValues: own.values, values: property.values } ] : [];
    });
  });
}

function toPairs(name, values) {
  return values.map(function(value) {
    return { name: name, value: value };
  });
}
