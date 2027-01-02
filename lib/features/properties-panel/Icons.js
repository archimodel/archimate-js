import { h } from '@bpmn-io/properties-panel/preact';

import * as CX from '../../metamodel/Concept';

import {
  CONNECTION_LINE,
  NOTE,
  VIEW,
  getLayerType,
  getPictoRef
} from '../../util/ModelUtil';

import PathMap from '../../draw/PathMap';
import { getDefaultColor } from '../../util/ColorUtil';
import { EYE_OUTLINE, EYE_STRIKE } from '../../util/EyeIconUtil';

const pathMap = new PathMap();

const WHITE = '#fff',
      BLACK = 'currentColor';

const ARROW = ' m 3 3 l -6 -6 l 8 -2 z';

// the objects without a pictogram in the PathMap, in 18 x 18: relationships, junctions, notes and views
const PATHS = {
  [CX.RELATIONSHIP_COMPOSITION]: { d: 'm 17 1 l -8 8 l -1 7 l -7 1 l 1 -7 l 7 -1', fill: BLACK },
  [CX.RELATIONSHIP_AGGREGATION]: { d: 'm 17 1 l -8 8 l -1 7 l -7 1 l 1 -7 l 7 -1', fill: WHITE },
  [CX.RELATIONSHIP_ASSIGNMENT]: { d: 'm 3 17 a 1 1 0 0 0 1 -5 a 1 1 0 0 0 -1 5 m -1 -1 l 10 -10' + ARROW, fill: BLACK },
  [CX.RELATIONSHIP_REALIZATION]: { d: 'm 1 17 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1' + ARROW, fill: WHITE },
  [CX.RELATIONSHIP_ASSOCIATION]: { d: 'm 1 17 l 16 -16' },
  [CX.RELATIONSHIP_INFLUENCE]: { d: 'm 1 17 l 2 -2 m 2 -2 l 3 -3 m 2 -2 l 3 -3 m 2 -2 l 2 -2 m -2 8 l 2 -8 m 0 0 l -8 2 m 1 11 l 5 0 m -2.5 -2.5 l 0 5' },
  [CX.RELATIONSHIP_ACCESS]: { d: 'm 1 17 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m 1 -1 l 1 -1 m -7 1 l 8 -2 m -2 8 l 2 -8' },
  [CX.RELATIONSHIP_SERVING]: { d: 'm 1 17 l 16 -16 m -8 2 l 8 -2 m -2 8 l 2 -8' },
  [CX.RELATIONSHIP_TRIGGERING]: { d: 'm 1 17 l 11 -11' + ARROW, fill: BLACK },
  [CX.RELATIONSHIP_FLOW]: { d: 'm 1 17 l 2 -2 m 2 -2 l 3 -3 m 2 -2 l 2 -2' + ARROW, fill: BLACK },
  [CX.RELATIONSHIP_SPECIALIZATION]: { d: 'm 1 17 l 11 -11' + ARROW, fill: WHITE },
  [CX.RELATIONSHIP_JUNCTION_AND]: { d: 'm 3 9 a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0 z', fill: BLACK },
  [CX.RELATIONSHIP_JUNCTION_OR]: { d: 'm 3 9 a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0 z', fill: WHITE },
  [CONNECTION_LINE]: { d: 'm 1 17 l 16 -16', dash: '4 1.5 1.5 1.5' },
  [NOTE]: { d: 'm 1.5 1.5 h 15 v 11 l -3 3 h -12 z m 3.5 4 h 8 m -8 3 h 8 m -8 3 h 6 z', fill: WHITE },
  [VIEW]: { d: 'm 0.5 3 h 6 v 4 h -6 z m 6 2 h 5 m 0 -2 h 6 v 4 h -6 v -4 m -8 10 v -6 z h 8 m 0 -2 h 6 v 4 h -6 z', fill: WHITE }
};

const icons = {};

/**
 * The icon of a type, as on the canvas and in the palette.
 *
 * @param {string} type e.g. 'BusinessActor', 'Serving', 'Label' (a note), 'root' (a view)
 *
 * @return {Function} a component; props: width and height
 */
export function getIcon(type) {
  if (!icons[type]) {
    const parts = getParts(type);

    icons[type] = function Icon({ width = 18, height = 18 }) {
      return h('svg', { width, height, viewBox: '0 0 18 18', 'aria-hidden': 'true' },
        parts.map((part, index) => h('path', {
          key: index,
          d: part.d,
          fill: part.fill || 'none',
          stroke: part.stroke || 'currentColor',
          'stroke-width': part.width || 0.9,
          'stroke-linejoin': 'round',
          'stroke-dasharray': part.dash
        }))
      );
    };
  }

  return icons[type];
}

export function FolderIcon() {
  return h('svg', { width: 18, height: 18, viewBox: '0 0 18 18', 'aria-hidden': 'true' },
    h('path', {
      d: 'M 1.5 4 a 1 1 0 0 1 1 -1 h 4.5 l 1.5 2 h 7 a 1 1 0 0 1 1 1 v 8 a 1 1 0 0 1 -1 1 h -13 a 1 1 0 0 1 -1 -1 z',
      fill: 'hsl(225, 10%, 88%)',
      stroke: 'hsl(225, 10%, 45%)',
      'stroke-width': 1
    })
  );
}

export function CheckIcon() {
  return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' },
    h('path', {
      d: 'M 3 8.5 l 3.5 3.5 l 6.5 -8',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );
}

// the icons of the buttons are about 12 px wide, as the ones of @bpmn-io/properties-panel
export function CloseIcon() {
  return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' },
    h('path', {
      d: 'M 3.5 3.5 l 9 9 m 0 -9 l -9 9',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round'
    })
  );
}

// an arrow that goes out of a frame
export function OpenIcon() {
  return h('svg', { width: 16, height: 16, viewBox: '1 1 14 14', 'aria-hidden': 'true' },
    h('path', {
      d: 'M 7 3.5 h -3.5 v 9 h 9 v -3.5 M 9.5 3 h 3.5 v 3.5 M 13 3 l -5.5 5.5',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );
}

export function PencilIcon() {
  return h('svg', { width: 16, height: 16, viewBox: '1 1 14 14', 'aria-hidden': 'true' },
    h('path', {
      d: 'M 3 13 l 0.7 -3 l 7 -7 l 2.3 2.3 l -7 7 z M 9 4.7 l 2.3 2.3',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.4,
      'stroke-linejoin': 'round'
    })
  );
}

// 16 x 16, in thin lines
function createLineIcon(d) {
  return function LineIcon() {
    return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' },
      h('path', {
        d,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.3,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      })
    );
  };
}

// see EyeIconUtil
function createEyeIcon(isStruck) {
  return function Eye() {
    return h('svg', { width: 18, height: 18, viewBox: '0 0 22 22', 'aria-hidden': 'true' },

      // a gap on both sides of the stroke, on any background
      isStruck && h('mask', { id: 'ajs-eye-mask' },
        h('rect', { width: 22, height: 22, fill: '#fff' }),
        h('path', { d: EYE_STRIKE, stroke: '#000', 'stroke-width': 4, 'stroke-linecap': 'round' })
      ),
      h('g', { mask: isStruck ? 'url(#ajs-eye-mask)' : undefined },
        h('path', { d: EYE_OUTLINE, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }),
        h('circle', { cx: 11, cy: 11, r: 3, fill: 'currentColor' })
      ),
      isStruck && h('path', { d: EYE_STRIKE, stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' })
    );
  };
}

export const EyeIcon = createEyeIcon(false);

export const EyeOffIcon = createEyeIcon(true);

export const LockIcon = createLineIcon(
  'M 3.5 7.2 h 9 v 6.3 h -9 z M 5.3 7.2 v -2 a 2.7 2.7 0 0 1 5.4 0 v 2 M 8 9.7 v 1.4'
);

export const UnlockIcon = createLineIcon(
  'M 3.5 7.2 h 9 v 6.3 h -9 z M 5.3 7.2 v -2.7 a 2.7 2.7 0 0 1 5.2 -1 M 8 9.7 v 1.4'
);

export function GearIcon() {
  return h('svg', { width: 16, height: 16, viewBox: '-1 -1 18 18', 'aria-hidden': 'true' },
    h('path', {
      d: 'M 6.68 3.07 6.84 1.10 9.16 1.10 9.32 3.07 10.55 3.58 12.06 2.30 13.70 3.94 12.42 5.45 12.93 6.68 14.90 6.84 14.90 9.16 12.93 9.32 12.42 10.55 13.70 12.06 12.06 13.70 10.55 12.42 9.32 12.93 9.16 14.90 6.84 14.90 6.68 12.93 5.45 12.42 3.94 13.70 2.30 12.06 3.58 10.55 3.07 9.32 1.10 9.16 1.10 6.84 3.07 6.68 3.58 5.45 2.30 3.94 3.94 2.30 5.45 3.58 Z M 10.3 8 a 2.3 2.3 0 1 0 -4.6 0 a 2.3 2.3 0 1 0 4.6 0 Z',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.5,
      'stroke-linejoin': 'round'
    })
  );
}

// see PathMap#getParts
function getParts(type) {
  if (PATHS[type]) {
    return [ PATHS[type] ];
  }

  const fill = getDefaultColor(type, getLayerType(type));

  return pathMap.getParts(getPictoRef(type)).map((part) => ({
    ...part,
    d: part.d.replace('{mx},{my}', '0,0'),
    fill: part.fill === 'stroke' ? BLACK : part.fill || fill
  }));
}
