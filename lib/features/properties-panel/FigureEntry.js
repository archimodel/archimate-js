import { h } from '@bpmn-io/properties-panel/preact';

import {
  BORDER_ASPECT_MAP,
  GROUPING_DASHARRAY,
  MOTIVATION_CORNER_CUT,
  getCutCornerPath,
  getPictoOffset,
  getRoundRectPath
} from '../../draw/ArchimateRendererUtil';

import PathMap from '../../draw/PathMap';

import { ASPECT_MOTIVATION, OTHER_GROUPING } from '../../metamodel/Concept';
import { getSolidColor } from '../../util/ColorUtil';
import { FIGURE_ICON } from '../../util/FigureUtil';
import { getAspectType, getPictoRef } from '../../util/ModelUtil';

const pathMap = new PathMap();

// a node of the default size
const BOUNDS = { x: 0, y: 0, width: 120, height: 55 };

/**
 * The two figures of a node, drawn with its colors: a box with the icon of the element in its
 * corner, or the icon itself. A click changes the figure.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {djs.model.Shape} props.element
 * @param {Function} props.getValue 'icon', or nothing for a box
 * @param {Function} props.setValue
 * @param {boolean} [props.disabled]
 * @param {Function} props.translate
 */
export default function FigureEntry(props) {
  const { id, element, getValue, setValue, disabled, translate } = props;

  const value = getValue();

  const choices = [
    { figure: undefined, label: translate('Box'), parts: getBoxParts(element) },
    { figure: FIGURE_ICON, label: translate('Icon'), parts: getIconParts(element) }
  ];

  return h('div', { class: 'bio-properties-panel-entry', 'data-entry-id': id },
    h('div', { class: 'ajs-figures', role: 'group', 'aria-label': translate('Figure') },
      choices.map(({ figure, label, parts }) => h('button', {
        key: label,
        type: 'button',
        title: label,
        'aria-label': label,
        'aria-pressed': String(figure === value),
        'data-figure': figure || 'box',
        disabled,
        onClick: () => figure !== value && setValue(figure)
      }, h('svg', { viewBox: '-3 -3 126 61', 'aria-hidden': 'true' },
        parts.map((part, index) => h('path', { key: index, 'stroke-linejoin': 'round', ...part }))
      )))
    )
  );
}

function getBoxParts(element) {
  const { fillColor, lineColor } = element.style,
        aspect = getAspectType(element.type),
        pictoRef = getPictoRef(element.type);

  const box = {
    d: aspect === ASPECT_MOTIVATION ?
      getCutCornerPath(BOUNDS, MOTIVATION_CORNER_CUT) :
      getRoundRectPath(BOUNDS, BORDER_ASPECT_MAP.get(aspect) || 0),
    fill: fillColor,
    stroke: lineColor,
    'stroke-width': 1.5,
    'stroke-dasharray': element.type === OTHER_GROUPING ? GROUPING_DASHARRAY : undefined
  };

  const picto = pathMap.getParts(pictoRef).map((part) => ({
    d: pathMap.getScaledPath(pictoRef, {
      part,
      abspos: { x: BOUNDS.width - getPictoOffset(aspect), y: 2 }
    }),
    fill: part.fill === 'stroke' ? 'black' : part.fill || fillColor,
    stroke: part.stroke || 'black',
    'stroke-width': part.width || 1,
    'stroke-dasharray': part.dash
  }));

  return [ box, ...picto ];
}

function getIconParts(element) {
  const { fillColor, lineColor } = element.style,
        solidColor = getSolidColor(lineColor),
        pictoRef = getPictoRef(element.type),
        height = BOUNDS.height * pathMap.getFigureHeightShare(pictoRef),
        bounds = { ...BOUNDS, y: (BOUNDS.height - height) / 2, height };

  return pathMap.getFigureParts(pictoRef, bounds).map((part) => ({
    d: part.d,
    fill: part.fill === 'stroke' ? solidColor : part.fill || fillColor,
    stroke: part.stroke || (part.width ? solidColor : lineColor),
    'stroke-width': Math.max(part.width || 0, 1.5),
    'stroke-dasharray': part.dash
  }));
}
