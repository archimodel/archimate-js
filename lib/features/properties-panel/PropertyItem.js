import { h } from '@bpmn-io/properties-panel/preact';
import { useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { ArrowIcon, CreateIcon, DeleteIcon } from '@bpmn-io/properties-panel';

import { parseCurrency } from '../../util/PropertyValueUtil';

import { LockIcon } from './Icons';
import PropertyValue from './PropertyValue';

/**
 * A property of an object: its name, and once open its values. Its name, its type and its format
 * are changed for the whole model, in the PropertiesManager.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {{ name: string, type: string, format: string|undefined, values: Array<string> }} props.property
 * @param {boolean} [props.isNew] just added: its value takes the focus
 * @param {boolean} props.open
 * @param {Function} props.onToggle
 * @param {boolean} props.readOnly
 * @param {string} [props.lockedBy] the specialization that gives its value
 * @param {(values: Array<string>) => void} props.onChange
 * @param {Function} props.onRemove
 * @param {Function} props.translate
 */
export default function PropertyItem(props) {
  const { id, property, isNew, open, onToggle, readOnly, lockedBy, onChange, onRemove, translate } = props;

  const { name, type, format, values } = property;

  const ref = useRef(null),

        // a value that is only in the panel until it has a text
        [ isAdding, setAdding ] = useState(false),
        isRefused = useRef(false);

  const nodeId = 'bio-properties-panel-' + id,
        rows = isAdding ? values.concat('') : values,

        // a boolean has one value
        canAdd = !readOnly && type !== 'boolean';

  const saveValue = (index, value) => {
    setAdding(false);
    onChange(Object.assign(values.slice(), { [index]: value }));
  };

  const removeValue = (index) => {
    if (index < values.length) {
      onChange(values.filter((value, i) => i !== index));
    } else {
      setAdding(false);
    }
  };

  const addValue = () => {
    const field = ref.current.querySelector('.ajs-value-field'),
          input = field && field.querySelector('input');

    // one empty or incorrect field at a time
    if (input && (!input.value && !input.validity.badInput || input.getAttribute('aria-invalid') === 'true')) {
      return input.focus();
    }

    // saves the field being typed, unless it is incorrect
    if (field && field.contains(document.activeElement)) {
      isRefused.current = false;
      document.activeElement.blur();

      if (isRefused.current) {
        return input.focus();
      }
    }

    setAdding(true);
  };

  // a new amount has the currency of the one before it
  const currency = type === 'currency' ? parseCurrency(values[values.length - 1] || '')?.code : undefined;

  return h('div', { class: 'bio-properties-panel-list-item', ref },
    h('div', { class: 'bio-properties-panel-collapsible-entry ajs-property' + (open ? ' open' : '') + (lockedBy ? ' ajs-property-locked' : ''), 'data-entry-id': id },
      h('div', { class: 'bio-properties-panel-collapsible-entry-header', onClick: onToggle },
        h('div', { class: 'bio-properties-panel-collapsible-entry-header-title', title: name }, name),
        h('button', {
          type: 'button',
          title: translate('Toggle list item'),
          'aria-expanded': String(open),
          class: 'bio-properties-panel-arrow bio-properties-panel-collapsible-entry-arrow'
        }, h(ArrowIcon, { class: open ? 'bio-properties-panel-arrow-down' : 'bio-properties-panel-arrow-right' })),
        lockedBy && h('span', {
          class: 'ajs-property-lock',
          title: translate('Locked by the specialization «{name}»', { name: lockedBy })
        }, h(LockIcon)),
        !readOnly && h('button', {
          type: 'button',
          title: translate('Delete item'),
          class: 'bio-properties-panel-remove-entry',
          onClick: (event) => {
            event.stopPropagation();
            onRemove();
          }
        }, h(DeleteIcon))
      ),
      h('div', { class: 'bio-properties-panel-collapsible-entry-entries' + (open ? ' open' : '') },
        rows.map((value, index) => h('div', { class: 'ajs-property-row', key: type + index },
          h(PropertyValue, {
            id: nodeId + '-value-' + index,
            label: name,
            type,
            format,
            value,
            currency,
            readOnly,
            isNew: isNew || index >= values.length,
            onSave: (newValue) => saveValue(index, newValue),
            onRefuse: () => { isRefused.current = true; },
            onCancel: () => index >= values.length && setAdding(false),
            translate
          }),
          !readOnly && rows.length > 1 && h('button', {
            type: 'button',
            title: translate('Delete this value'),
            class: 'bio-properties-panel-remove-entry',
            onClick: () => removeValue(index)
          }, h(DeleteIcon)),
          canAdd && (index === rows.length - 1 ? h('button', {
            type: 'button',
            title: translate('Add a value'),
            class: 'bio-properties-panel-add-entry ajs-property-add',

            // the field keeps the focus until the click
            onMouseDown: (event) => event.preventDefault(),
            onClick: addValue
          }, h(CreateIcon)) : h('span', { class: 'ajs-property-add' }))
        ))
      )
    )
  );
}
