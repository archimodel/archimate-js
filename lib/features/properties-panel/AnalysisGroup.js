import { h } from '@bpmn-io/properties-panel/preact';

import { CollapsibleEntry, Group } from '@bpmn-io/properties-panel';

import { VIEW, getRelationships, is } from '../../util/ModelUtil';
import { getConceptLabel } from '../../util/ConceptUtil';
import { getViewsShowing } from '../../util/UsageUtil';
import { ARCHIMATE_VIEW } from '../../metamodel/Concept';

import { getIcon } from './Icons';

/**
 * Where an element or a relationship is used: the views that show it, and the relationships
 * that start or end on it. A double-click, or Enter, opens an object of the lists.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {ModdleElement} props.concept
 * @param {ModdleElement} props.model
 * @param {(object: ModdleElement) => void} props.onOpen
 * @param {Function} props.translate
 */
export default function AnalysisGroup(props) {
  const { id, label, element, concept, model, onOpen, translate } = props;

  const list = (listId, listLabel, objects) => ({
    id: listId,
    component: CollapsibleEntry,
    label: [
      h('span', { key: 'label' }, translate(listLabel)),

      // as the number of properties: none for an empty list
      objects.length > 0 && h('span', {
        key: 'badge',
        class: 'bio-properties-panel-list-badge',
        title: translate(`List contains {numOfItems} item${ objects.length > 1 ? 's' : '' }`, { numOfItems: objects.length })
      }, objects.length)
    ],
    translate,
    entries: objects.length ? [ { id: listId + '-objects', component: ObjectList, objects, onOpen, translate } ] : []
  });

  return h(Group, {
    id,
    label,
    element,
    translate,
    entries: [
      list('usedInViews', 'Used in views', getViewsShowing(model, concept)),
      list('modelRelations', 'Model relations', getRelationships(model).filter(
        ({ source, target }) => source === concept || target === concept
      ))
    ]
  });
}

function ObjectList({ objects, onOpen, translate }) {
  const rows = objects
    .map((object) => ({ object, label: getConceptLabel(object) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  return h('ul', { class: 'ajs-analysis-list' }, rows.map(({ object, label }) => {
    const isView = is(object, ARCHIMATE_VIEW);

    return h('li', { key: object.id },
      h('button', {
        type: 'button',
        'data-object-id': object.id,
        title: label + '\n' + translate(isView ? 'Double-click to open the view' : 'Double-click to see its details'),
        onDblClick: () => onOpen(object),
        onKeyDown: (event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onOpen(object);
          }
        }
      },
      h(getIcon(isView ? VIEW : object.type), {}),
      h('span', null, label)
      )
    );
  }));
}
