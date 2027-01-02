import { getConcept } from './ConceptUtil';
import { getConceptProperties, getElements, getPropertyValues, getRelationships } from './ModelUtil';
import { getNodes } from './UsageUtil';

/**
 * The specializations of a model (am:specializations, ArchiMate 3.2, 14.2): each one has a name, the
 * type of the elements or relationships it specializes, an image, and properties. A locked value is
 * the same on all its elements or relationships; another one is only the value they start with.
 *
 * A specialization can have a parent of the same type (parentRef). It has the properties and the
 * image of its parent, and only holds what it adds or changes: a change of the parent goes down.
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
  return getConceptSpecializations(concept).map(getInheritedImage).find(Boolean);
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
 * A change that is not made yet, to know what it would replace.
 *
 * @typedef { { specialization: ModdleElement, properties?: Array<Object>, parent?: ModdleElement|null } } Draft
 */

/**
 * The properties of a specialization, with the ones of its parents first. `source` is the
 * specialization that gives the value: a parent when it is locked there, or not changed below.
 *
 * @param {ModdleElement} specialization
 * @param {Draft} [draft]
 *
 * @return {Array<{ id: string, name: string, type: string, format: string|undefined, values: Array<string>, locked: boolean, source: ModdleElement }>}
 */
export function getSpecializationProperties(specialization, draft) {
  var properties = new Map();

  [ specialization ].concat(getSpecializationParents(specialization, draft)).reverse().forEach(function(source) {
    var own = draft && draft.specialization === source && draft.properties || getOwnProperties(source);

    own.forEach(function(property) {
      var inherited = properties.get(property.name);

      if (!inherited || !inherited.locked) {
        properties.set(property.name, Object.assign({}, property, { source: source }));
      }
    });
  });

  return Array.from(properties.values());
}

/**
 * The properties that a specialization adds to the ones of its parent, or changes.
 *
 * @param {ModdleElement} specialization
 *
 * @return {Array<{ id: string, name: string, type: string, format: string|undefined, values: Array<string>, locked: boolean }>}
 */
export function getOwnProperties(specialization) {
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
 * @param {ModdleElement} specialization
 * @param {Draft} [draft]
 *
 * @return {Array<ModdleElement>} its parent, the parent of this one...
 */
export function getSpecializationParents(specialization, draft) {
  var parents = [],
      parent = specialization;

  function getParent(child) {
    return draft && draft.specialization === child && draft.parent !== undefined ? draft.parent : child.parentRef;
  }

  // a file can have a loop
  while ((parent = getParent(parent)) && parent !== specialization && !parents.includes(parent)) {
    parents.push(parent);
  }

  return parents;
}

/**
 * @param {ModdleElement} model
 * @param {ModdleElement} specialization
 *
 * @return {Array<ModdleElement>} the specialization, and the ones below it
 */
export function getSpecializationBranch(model, specialization) {
  return getSpecializations(model).filter(function(other) {
    return other === specialization || getSpecializationParents(other).includes(specialization);
  });
}

/**
 * The specializations in the order of their tree: each one before its children, by name.
 *
 * @param {ModdleElement} model
 *
 * @return {Array<{ specialization: ModdleElement, depth: number }>}
 */
export function getSpecializationTree(model) {
  var all = getSpecializations(model).slice().sort(function(a, b) {
    return a.name.localeCompare(b.name) || a.type.localeCompare(b.type);
  });

  var tree = [],
      added = new Set();

  function add(specialization, depth) {
    if (added.has(specialization)) {
      return;
    }

    added.add(specialization);
    tree.push({ specialization: specialization, depth: depth });

    all.forEach(function(child) {
      if (child.parentRef === specialization) {
        add(child, depth + 1);
      }
    });
  }

  all.forEach(function(specialization) {
    if (!specialization.parentRef) {
      add(specialization, 0);
    }
  });

  // the ones of a loop
  all.forEach(function(specialization) {
    add(specialization, 0);
  });

  return tree;
}

/**
 * What a new specialization copies from an element or a relationship: its properties, and the image
 * of its nodes. Nothing that the parent already gives.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} concept
 * @param {ModdleElement|null} [parent] of the new specialization
 *
 * @return {{ properties: Array<{ name: string, values: Array<string>, locked: boolean }>, image: ModdleElement|undefined }}
 */
export function getSpecializationCopy(model, concept, parent) {
  var inherited = parent ? getSpecializationProperties(parent) : [];

  var image = getNodes(model).filter(function(node) {
    return node.elementRef === concept;
  }).map(function(node) {
    return node.imageRef || getSpecializationImage(concept);
  }).find(Boolean);

  return {
    properties: getPropertyValues(concept).filter(function(property) {
      return !inherited.some(function(other) {
        return other.name === property.name && (other.locked || hasSameValues(other, property));
      });
    }).map(function(property) {
      return { name: property.name, values: property.values, locked: false };
    }),
    image: parent && image === getInheritedImage(parent) ? undefined : image
  };
}

/**
 * @param {ModdleElement} specialization
 *
 * @return {ModdleElement|undefined} its image, or the one of the nearest parent that has one
 */
export function getInheritedImage(specialization) {
  return [ specialization ].concat(getSpecializationParents(specialization)).map(function(other) {
    return other.imageRef;
  }).find(Boolean);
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
        locked.set(property.name, { values: property.values, specialization: property.source });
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

      return property && own.values.some(Boolean) && !hasSameValues(own, property) ?
        [ { concept: concept, name: own.name, oldValues: own.values, values: property.values } ] : [];
    });
  });
}

/**
 * The values that a change of a specialization would replace, on its elements or relationships and on
 * the ones of the specializations below it.
 *
 * @param {ModdleElement} model
 * @param {Draft} draft
 *
 * @return {Array<Object>} see getReplacedValues
 */
export function getDraftReplacedValues(model, draft) {
  return getSpecializationBranch(model, draft.specialization).flatMap(function(specialization) {
    return getReplacedValues(
      getSpecializedConcepts(model, specialization),
      getSpecializationProperties(specialization, draft)
    );
  });
}

function hasSameValues(property, other) {
  return property.values.join('\n') === other.values.join('\n');
}

function toPairs(name, values) {
  return values.map(function(value) {
    return { name: name, value: value };
  });
}
