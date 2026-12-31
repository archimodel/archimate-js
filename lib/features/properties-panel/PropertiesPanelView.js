import { h } from '@bpmn-io/properties-panel/preact';
import { useMemo } from '@bpmn-io/properties-panel/preact/hooks';

import { PropertiesPanel } from '@bpmn-io/properties-panel';

import { isArray } from 'min-dash';

/**
 * The content of the "Details" panel, drawn by @bpmn-io/properties-panel. The object is in the title
 * of the panel (ObjectTitle), not in the header of the library.
 */
export default function PropertiesPanelView(props) {
  const { element, groups, layout, onLayoutChanged, eventBus, translate } = props;

  const key = element && !isArray(element) ? element.id : 'none';

  // read once per element: then the panel keeps its own layout
  const layoutConfig = useMemo(() => layout, [ key ]);

  return h(PropertiesPanel, {

    // another element, other fields: a text being typed is saved in the element it was typed for
    key,
    element,
    groups,
    placeholderProvider: getPlaceholderProvider(translate),
    layoutConfig,
    layoutChanged: onLayoutChanged,
    eventBus
  });
}

function getPlaceholderProvider(translate) {
  return {
    getEmpty: () => ({ text: translate('Select an element to see its details.') }),
    getMultiple: () => ({ text: translate('Several elements are selected. Select a single one to see its details.') })
  };
}
