import { FULL_ELEMENT_MAP, getLayerType } from '../util/ModelUtil';
import { RELATIONSHIP_LETTERS } from '../util/RelationshipUtil';

/**
 * The rules of the ArchiMate 3.2 metamodel as JSON, for the programs that check a model
 * without the modeler (the ArchiModel API checks a type change with it):
 *
 *   {
 *     archimate: '3.2',
 *     elements: { BusinessActor: { layer: 'Business' }, ... },   the element types
 *     relationships: [ 'Access', ... ],                          the relationship types (junctions included)
 *     allowed: { BusinessActor: { BusinessRole: [ 'Assignment', ... ], ... }, ... }
 *   }
 *
 * `allowed[source][target]`: the relationships allowed from a source type to a target type,
 * a source being an element or a relationship (a relationship to a relationship). It is
 * built from the same maps as the modeler (lib/metamodel), so both always agree;
 * `npm run metamodel` writes it to resources/metamodel.json.
 *
 * @return {Object}
 */
export function exportMetamodel() {
  const elements = {}, relationships = [], allowed = {};

  for (const [ type, definition ] of FULL_ELEMENT_MAP) {
    if (!definition.relationshipMap) {
      continue;
    }
    if (definition.layer) {
      elements[type] = { layer: getLayerType(type) };
    } else {
      relationships.push(type);
    }
    const targets = {};
    for (const [ target, letters ] of definition.relationshipMap) {
      if (!letters) {
        continue;
      }
      targets[target] = [ ...letters ].map(letter => RELATIONSHIP_LETTERS[letter]);
    }
    allowed[type] = sorted(targets);
  }

  return { archimate: '3.2', elements: sorted(elements), relationships: relationships.sort(), allowed: sorted(allowed) };
}

function sorted(object) {
  return Object.fromEntries(Object.entries(object).sort(([ a ], [ b ]) => a.localeCompare(b)));
}
