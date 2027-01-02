import { h } from '@bpmn-io/properties-panel/preact';

import {
  BORDER_ASPECT_MAP,
  GROUPING_DASHARRAY,
  MOTIVATION_CORNER_CUT,
  getCutCornerPath,
  getPictoOffset,
  getRoundRectPath,
  PICTO_SIZE
} from '../../draw/ArchimateRendererUtil';

import PathMap from '../../draw/PathMap';

import { ASPECT_MOTIVATION, OTHER_GROUPING } from '../../metamodel/Concept';
import { getSolidColor } from '../../util/ColorUtil';
import { FIGURE_ICON, getNodeImage } from '../../util/FigureUtil';
import { getImageUrl } from '../../util/ImageUtil';
import { getAspectType, getPictoRef } from '../../util/ModelUtil';

import { CloseIcon } from './Icons';

const pathMap = new PathMap();

// a node of the default size
const BOUNDS = { x: 0, y: 0, width: 120, height: 55 };

/**
 * The two figures of a node, drawn with its colors: a box with the icon of the element in its
 * corner, or the icon itself. A click changes the figure. Under them, the image of the model that
 * takes the place of the icon.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {djs.model.Shape} props.element
 * @param {Function} props.getValue 'icon', or nothing for a box
 * @param {Function} props.setValue
 * @param {(button: HTMLElement) => void} props.onChooseImage
 * @param {Function} props.onRemoveImage
 * @param {boolean} [props.disabled]
 * @param {Function} props.translate
 */
export default function FigureEntry(props) {
  const { id, element, getValue, setValue, onChooseImage, onRemoveImage, disabled, translate } = props;

  const value = getValue(),
        image = getNodeImage(element),

        // not the one of the specialization
        ownImage = element.businessObject.imageRef;

  const choices = [
    { figure: undefined, label: translate('Box'), parts: getBoxParts(element, image), bounds: getCornerBounds(element) },
    { figure: FIGURE_ICON, label: translate('Icon'), parts: image ? [] : getIconParts(element), bounds: BOUNDS }
  ];

  return h('div', { class: 'bio-properties-panel-entry', 'data-entry-id': id },
    h('div', { class: 'ajs-figures', role: 'group', 'aria-label': translate('Figure') },
      choices.map(({ figure, label, parts, bounds }) => h('button', {
        key: label,
        type: 'button',
        title: label,
        'aria-label': label,
        'aria-pressed': String(figure === value),
        'data-figure': figure || 'box',
        disabled,
        onClick: () => figure !== value && setValue(figure)
      }, h('svg', { viewBox: '-3 -3 126 61', 'aria-hidden': 'true' },
        parts.map((part, index) => h('path', { key: index, 'stroke-linejoin': 'round', ...part })),
        image && h('image', { key: 'image', href: getImageUrl(image), ...bounds })
      )))
    ),
    (ownImage || !disabled) && h('div', { class: 'ajs-figure-image' },
      h('button', {
        type: 'button',
        class: 'ajs-figure-image-choose',
        title: translate('Open the image library'),
        disabled,
        onClick: (event) => onChooseImage(event.currentTarget)
      }, ownImage ? ownImage.name : translate('Choose an image…')),
      ownImage && !disabled && h('button', {
        type: 'button',
        class: 'ajs-icon-button',
        title: translate('Use the icon of the element or of its specialization'),
        onClick: onRemoveImage
      }, h(CloseIcon))
    )
  );
}

// the place of the icon in the box
function getCornerBounds(element) {
  return {
    x: BOUNDS.width - getPictoOffset(getAspectType(element.type)),
    y: 2,
    width: PICTO_SIZE,
    height: PICTO_SIZE
  };
}

function getBoxParts(element, image) {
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

  if (image) {
    return [ box ];
  }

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
