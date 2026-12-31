import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useRef } from '@bpmn-io/properties-panel/preact/hooks';

import { CloseIcon } from '../properties-panel/Icons';

/**
 * Keyboard: the left and right arrows go from one tab to another, Delete closes one.
 *
 * @param {Object} props
 * @param {Array<{ view: ModdleElement, id: string, name: string }>} props.tabs
 * @param {ModdleElement} props.current
 * @param {(view: ModdleElement) => void} props.onShow
 * @param {(view: ModdleElement) => void} props.onClose
 * @param {Function} props.translate
 */
export default function ViewTabsView({ tabs, current, onShow, onClose, translate }) {
  const ref = useRef(null),
        canClose = tabs.length > 1;

  const getCurrentTab = () => ref.current.querySelector('[aria-selected="true"]');

  // with many tabs, the current one may be out of the bar
  useEffect(() => {
    getCurrentTab()?.parentNode.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [ current, tabs.length ]);

  const handleKeyDown = async (event) => {
    const index = tabs.findIndex(({ view }) => view === current),
          offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

    if (offset) {
      event.preventDefault();
      await onShow(tabs[(index + offset + tabs.length) % tabs.length].view);
    } else if (event.key === 'Delete' && canClose) {
      event.preventDefault();
      await onClose(current);
    } else {
      return;
    }

    // drawn again
    setTimeout(() => ref.current && getCurrentTab()?.focus());
  };

  return h('div', { class: 'ajs-view-tablist', role: 'tablist', 'aria-label': translate('Open views'), ref },
    tabs.map(({ view, id, name }) => {
      const isCurrent = view === current;

      return h('div', {
        key: id,
        role: 'presentation',
        class: isCurrent ? 'ajs-view-tab ajs-view-tab-current' : 'ajs-view-tab'
      },
      h('button', {
        type: 'button',
        role: 'tab',
        'data-view-id': id,
        'aria-selected': String(isCurrent),
        tabIndex: isCurrent ? 0 : -1,
        title: name,
        onKeyDown: handleKeyDown,
        onClick: () => !isCurrent && onShow(view)
      }, name),
      canClose && h('button', {
        type: 'button',
        class: 'ajs-edit-button ajs-view-tab-close',
        tabIndex: -1,
        title: translate('Close the tab'),
        onClick: () => onClose(view)
      }, h(CloseIcon)));
    })
  );
}
