import { h } from '@bpmn-io/properties-panel/preact';
import { useLayoutEffect, useRef } from '@bpmn-io/properties-panel/preact/hooks';

/**
 * The name of a folder or of the model being changed, in place of its text: saved with Enter or
 * when the field loses the focus, not with Escape. The node around it, that has a `tabindex`,
 * then gets the focus back.
 *
 * @param {Object} props
 * @param {string} props.name
 * @param {string} props.label for the screen readers
 * @param {string} [props.placeholder]
 * @param {(name: string) => void} props.onSave
 * @param {Function} props.onClose
 */
export default function NameInput({ name, label, placeholder, onSave, onClose }) {
  const ref = useRef(null),
        cancelled = useRef(false);

  // at once: the user may already be typing
  useLayoutEffect(() => {
    ref.current.focus();
    ref.current.select();
  }, []);

  const stop = (event) => event.stopPropagation();

  return h('input', {
    type: 'text',
    class: 'bio-properties-panel-input ajs-name-input',
    'aria-label': label,
    placeholder,
    defaultValue: name,
    ref,
    onClick: stop,
    onDblClick: stop,
    onKeyDown: (event) => {

      // not the keys of the tree nor of the panel
      event.stopPropagation();

      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        cancelled.current = event.key === 'Escape';

        // the input loses the focus
        event.target.closest('[tabindex]').focus();
      }
    },
    onBlur: (event) => {
      onClose();

      if (!cancelled.current) {
        onSave(event.target.value);
      }
    }
  });
}
