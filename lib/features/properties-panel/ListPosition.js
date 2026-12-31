import { useLayoutEffect, useState } from '@bpmn-io/properties-panel/preact/hooks';

const MARGIN = 8;

/**
 * The place of a list opened by a field: under it, or above it near the bottom of the window.
 * The list follows the field when a panel scrolls.
 *
 * @param {{ current: HTMLElement }} ref the field
 * @param {boolean} isOpen
 * @param {number} maxHeight
 * @return {Object|null} the style of the list, null while it is closed
 */
export function useListPosition(ref, isOpen, maxHeight) {
  const [ position, setPosition ] = useState(null);

  useLayoutEffect(() => {
    if (!isOpen) {
      return setPosition(null);
    }

    const update = () => setPosition(getPosition(ref.current, maxHeight));

    update();

    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);

    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [ isOpen ]);

  return isOpen ? position : null;
}

function getPosition(field, maxHeight) {
  const { left, width, top, bottom } = field.getBoundingClientRect(),
        below = window.innerHeight - bottom - MARGIN,
        above = top - MARGIN,
        isAbove = below < Math.min(maxHeight, above);

  return {
    left: left + 'px',
    minWidth: width + 'px',
    maxWidth: Math.max(width, window.innerWidth - left - MARGIN) + 'px',
    top: isAbove ? 'auto' : bottom + 'px',
    bottom: isAbove ? window.innerHeight - top + 'px' : 'auto',
    maxHeight: Math.min(maxHeight, isAbove ? above : below) + 'px'
  };
}
