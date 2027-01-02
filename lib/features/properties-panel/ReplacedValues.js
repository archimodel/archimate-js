import { h } from '@bpmn-io/properties-panel/preact';
import { useLayoutEffect, useRef } from '@bpmn-io/properties-panel/preact/hooks';

import { getConceptLabel } from '../../util/ConceptUtil';

const MAX_LISTED = 5;

/**
 * The question asked before locked values replace other ones.
 *
 * @param {Object} props
 * @param {Array<Object>} props.replaced see getReplacedValues
 * @param {Function} props.onReplace
 * @param {Function} props.onCancel
 * @param {Function} props.translate
 */
export default function ReplacedValues({ replaced, onReplace, onCancel, translate }) {
  const ref = useRef(null),
        others = replaced.length - MAX_LISTED;

  useLayoutEffect(() => {
    ref.current.focus();
    ref.current.scrollIntoView({ block: 'nearest' });
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {

      // not the window
      event.stopPropagation();
      onCancel();
    }
  };

  return h('div', { class: 'ajs-replaced-values', role: 'alertdialog', 'aria-label': translate('Replace values'), tabIndex: -1, ref, onKeyDown: handleKeyDown },
    h('p', null, translate('The locked values replace these ones:')),
    h('ul', null,
      replaced.slice(0, MAX_LISTED).map(({ concept, name, oldValues, values }) => h('li', { key: concept.id + name },
        h('strong', null, getConceptLabel(concept)), ' – ', name, ': ', oldValues.join(', '), ' → ', values.join(', ') || translate('empty')
      )),
      others > 0 && h('li', null, translate('and {others} more', { others }))
    ),
    h('div', { class: 'ajs-dialog-buttons' },
      h('button', { type: 'button', class: 'ajs-button ajs-button-primary', onClick: onReplace }, translate('Replace')),
      h('button', { type: 'button', class: 'ajs-button', onClick: onCancel }, translate('Cancel'))
    )
  );
}
