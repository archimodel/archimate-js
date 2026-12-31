import { h } from '@bpmn-io/properties-panel/preact';
import { useMemo, useState } from '@bpmn-io/properties-panel/preact/hooks';

import {
  EventContext,
  Group,
  LayoutContext,
  CreateIcon,
  TextAreaEntry,
  isTextAreaEntryEdited
} from '@bpmn-io/properties-panel';

import PropertiesGroup from '../properties-panel/PropertiesGroup';

import { filterTree } from './ModelTree';
import TreeView from './TreeView';

// how the objects are grouped in the explorer
export const GROUP_BY_FOLDER = 'folder',
             GROUP_BY_LAYER = 'layer';

const TABS = [
  { value: GROUP_BY_LAYER, label: 'By layer', title: 'By layer, whatever the folders of the model' },
  { value: GROUP_BY_FOLDER, label: 'By folder', title: 'In the folders of the model' }
];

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

// the tabs, the filter and the tree
function Explorer(props) {
  const { tree, grouping, onGroup, onCreateFolder, onCreateView, translate } = props;

  const [ filter, setFilter ] = useState(''),

        // where a folder or a view is being created: the id of its parent, null at the root, undefined for none
        [ newIn, setNewIn ] = useState(undefined);

  // what is new may not match the filter
  const startNew = (parentId) => {
    setFilter('');
    setNewIn(parentId);
  };

  const nodes = useMemo(() => filterTree(tree, filter), [ tree, filter ]);

  return [
    h('div', { class: 'ajs-tabs', key: 'grouping' },
      h(GroupingTabs, { grouping, onGroup, translate }),
      onCreateFolder && h('button', {
        type: 'button',
        class: 'ajs-edit-button ajs-tabs-add',
        title: translate('Create a folder'),
        onClick: () => startNew(null)
      }, h(CreateIcon))
    ),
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
      grouping,
      filtered: !!filter.trim(),
      selected: props.selected,
      openedView: props.openedView,
      onSelect: props.onSelect,
      onOpen: props.onOpen,
      newIn,
      onStartNew: startNew,
      onStopNew: () => setNewIn(undefined),
      onCreateFolder,
      onCreateView,
      onRenameFolder: props.onRenameFolder,
      onRenameObject: props.onRenameObject,
      onRemoveFolder: props.onRemoveFolder,
      translate
    }),
    !nodes.length && filter.trim() && h('p', { class: 'ajs-model-empty', key: 'empty' }, translate('No object matches the filter.'))
  ];
}

// two tabs, the layers or the folders of the model; the arrow keys go from one to the other
function GroupingTabs({ grouping, onGroup, translate }) {
  const handleKeyDown = (event) => {
    const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

    if (offset) {
      const tabs = event.currentTarget.children,
            index = (TABS.findIndex(({ value }) => value === grouping) + offset + TABS.length) % TABS.length;

      event.preventDefault();
      tabs[index].focus();
      onGroup(TABS[index].value);
    }
  };

  return h('div', {
    role: 'tablist',
    'aria-label': translate('Show the objects'),
    onKeyDown: handleKeyDown
  }, TABS.map(({ value, label, title }) => h('button', {
    key: value,
    type: 'button',
    role: 'tab',
    'data-grouping': value,
    'aria-selected': String(value === grouping),
    tabIndex: value === grouping ? 0 : -1,
    title: translate(title),
    onClick: () => value !== grouping && onGroup(value)
  }, translate(label))));
}
