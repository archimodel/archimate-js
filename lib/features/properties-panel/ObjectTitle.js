import { h } from '@bpmn-io/properties-panel/preact';

import { CONNECTION_LINE, getTypeName } from '../../util/ModelUtil';
import { getConcept } from '../../util/ConceptUtil';
import { getConceptSpecializations } from '../../util/SpecializationUtil';

import { getIcon } from './Icons';

/**
 * The title of the "Details" panel: the icon of the object, its name and its type under it. Only
 * its type when it has no name. A specialization takes the place of the type.
 *
 * @param {Object} props
 * @param {djs.model.Base} props.element
 * @param {Function} props.translate
 */
export default function ObjectTitle({ element, translate }) {
  const concept = getConcept(element),
        name = concept && concept.name && concept.name.trim(),
        type = translate(
          element.type === CONNECTION_LINE ? 'Note connection' : getTypeName(element.type) || element.type
        ),
        specialization = getConceptSpecializations(concept).map((other) => other.name).join(', ');

  return h('div', { class: 'ajs-object-title' },
    h(getIcon(element.type), { width: 22, height: 22 }),
    h('div', null,
      name && h('div', { class: 'ajs-object-name' }, name),
      h('div', { class: 'ajs-object-type' }, specialization || type)
    )
  );
}
