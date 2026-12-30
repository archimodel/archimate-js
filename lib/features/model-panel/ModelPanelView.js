import { h } from '@bpmn-io/properties-panel/preact';
import { useMemo, useState } from '@bpmn-io/properties-panel/preact/hooks';

import {
  EventContext,
  Group,
  LayoutContext,
  TextAreaEntry,
  isTextAreaEntryEdited
} from '@bpmn-io/properties-panel';

import PropertiesGroup from '../properties-panel/PropertiesGroup';

import { filterTree } from './ModelTree';
import TreeView from './TreeView';

/**
 * The content of the "Model" panel: sections as the ones of the "Details" panel.
 */
export default function ModelPanelView(props) {
  const { model, eventBus, layout, modeling, debounce, translate } = props;

  // the element of the fields, whose type is in the title of the large editor
  const element = useMemo(() => ({ id: model.id, type: translate('Model'), businessObject: model }), [ model ]);

  const documentation = {
    id: 'model-documentation',
    component: TextAreaEntry,
    isEdited: isTextAreaEntryEdited,
    label: translate('Documentation'),
    debounce,
    translate,
    disabled: !modeling,
    getValue: () => model.documentation,
    setValue: (value) => modeling.updateConcept(model, { documentation: value })
  };

  const section = (id, label, entry) => h(Group, {
    id,
    element,
    label: translate(label),
    shouldOpen: true,
    entries: [ entry ],
    translate
  });

  return h(EventContext.Provider, { value: { eventBus } },
    h(LayoutContext.Provider, { value: layout },
      h('div', { class: 'bio-properties-panel bio-theme-parent ajs-model' },
        h('div', { class: 'bio-properties-panel-scroll-container' },
          section('documentation', 'Documentation', documentation),
          h(PropertiesGroup, {
            id: 'modelProperties',
            label: translate('Properties'),
            element,
            concept: model,
            model,
            modeling,
            translate
          }),
          section('explorer', 'Explorer', { ...props, id: 'model-explorer', component: Explorer })
        )
      )
    )
  );
}

// the filter and the tree
function Explorer(props) {
  const { tree, translate } = props;

  const [ filter, setFilter ] = useState('');

  const nodes = useMemo(() => filterTree(tree, filter), [ tree, filter ]);

  return [
    h('div', { class: 'ajs-model-filter', key: 'filter' },
      h('input', {
        type: 'search',
        class: 'bio-properties-panel-input',
        placeholder: translate('Filter by name or type'),
        'aria-label': translate('Filter by name or type'),
        value: filter,
        onInput: (event) => setFilter(event.target.value)
      })
    ),
    h(TreeView, {
      key: 'tree',
      nodes,
      filtered: !!filter.trim(),
      selected: props.selected,
      openedView: props.openedView,
      onSelect: props.onSelect,
      onOpen: props.onOpen,
      onRenameFolder: props.onRenameFolder,
      onRemoveFolder: props.onRemoveFolder,
      translate
    }),
    !nodes.length && h('p', { class: 'ajs-model-empty', key: 'empty' }, translate('No object matches the filter.'))
  ];
}
