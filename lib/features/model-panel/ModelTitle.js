import { h } from '@bpmn-io/properties-panel/preact';
import { useState } from '@bpmn-io/properties-panel/preact/hooks';

import { PencilIcon } from '../properties-panel/Icons';

import NameInput from './NameInput';

/**
 * The name of the model, as the title of its panel: its pencil, or a double-click, changes it.
 *
 * @param {Object} props
 * @param {string} props.name the one of the model, or the text shown without a name
 * @param {(name: string) => void} [props.onRename] none: read-only
 * @param {Function} props.translate
 */
export default function ModelTitle({ name, onRename, translate }) {
  const [ isRenaming, setRenaming ] = useState(false);

  const rename = () => setRenaming(true);

  return h('div', { class: 'ajs-model-title' },
    h('div', { class: 'ajs-panel-name', tabIndex: -1, title: name, onDblClick: onRename && rename },
      isRenaming ? h(NameInput, {
        name,
        label: translate('Name of the model'),
        onSave: onRename,
        onClose: () => setRenaming(false)
      }) : name
    ),
    onRename && !isRenaming && h('button', {
      type: 'button',
      class: 'ajs-edit-button',
      title: translate('Rename the model'),
      onClick: rename
    }, h(PencilIcon))
  );
}
