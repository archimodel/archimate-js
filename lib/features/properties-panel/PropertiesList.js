import { h } from '@bpmn-io/properties-panel/preact';
import { useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import {
  ArrowIcon,
  CreateIcon,
  useLayoutState,
  useStickyIntersectionObserver
} from '@bpmn-io/properties-panel';

import { GearIcon } from './Icons';

/**
 * The section of a list of properties: the `ListGroup` of @bpmn-io/properties-panel, whose title
 * takes no other button, with the one of the properties manager.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {Array<preact.VNode>} props.items
 * @param {number} props.count of properties
 * @param {Function} [props.onAdd] none: read-only
 * @param {(button: HTMLElement) => void} [props.onManage] none: read-only
 * @param {Function} props.translate
 */
export default function PropertiesList(props) {
  const { id, label, items, count, onAdd, onManage, translate } = props;

  const ref = useRef(null);

  const [ open, setOpen ] = useLayoutState([ 'groups', id, 'open' ], false),
        [ sticky, setSticky ] = useState(false);

  useStickyIntersectionObserver(ref, 'div.bio-properties-panel-scroll-container', setSticky);

  const hasItems = count > 0;

  const handleAdd = (event) => {
    event.stopPropagation();
    setOpen(true);
    onAdd();
  };

  const handleManage = (event) => {
    event.stopPropagation();
    onManage(event.currentTarget);
  };

  return h('div', { class: 'bio-properties-panel-group', 'data-group-id': 'group-' + id, ref },
    h('div', {
      class: classNames('bio-properties-panel-group-header',
        !hasItems && 'empty', open && items.length && 'open', sticky && open && 'sticky'),
      onClick: hasItems ? () => setOpen(!open) : undefined
    },
    h('div', { class: 'bio-properties-panel-group-header-title' }, label),
    h('div', { class: 'bio-properties-panel-group-header-buttons' },
      onAdd && h('button', {
        type: 'button',
        title: translate('Add a property'),
        class: 'bio-properties-panel-group-header-button bio-properties-panel-add-entry',
        onClick: handleAdd
      }, h(CreateIcon)),
      onManage && h('button', {
        type: 'button',
        title: translate('Properties manager'),
        class: 'bio-properties-panel-group-header-button ajs-properties-manager-open',
        onClick: handleManage
      }, h(GearIcon)),
      hasItems && h('div', {
        title: translate(`List contains {numOfItems} item${ count > 1 ? 's' : '' }`, { numOfItems: count }),
        class: 'bio-properties-panel-list-badge'
      }, count),
      hasItems && h('button', {
        type: 'button',
        title: translate('Toggle section'),
        class: 'bio-properties-panel-group-header-button bio-properties-panel-arrow'
      }, h(ArrowIcon, { class: open ? 'bio-properties-panel-arrow-down' : 'bio-properties-panel-arrow-right' }))
    )),
    h('div', { class: classNames('bio-properties-panel-list', open && items.length && 'open') }, items)
  );
}

function classNames(...names) {
  return names.filter(Boolean).join(' ');
}
