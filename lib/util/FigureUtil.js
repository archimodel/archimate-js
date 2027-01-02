import { getImageRatio } from './ImageUtil';
import { getPictoRef, NODE_ELEMENT } from './ModelUtil';
import { getSpecializationImage } from './SpecializationUtil';

// the value of am:figure: the icon of the element in place of the box
export var FIGURE_ICON = 'icon';

// the smallest side of a node (diagram-js)
var MIN_SIZE = 10;

// the name of a figure without a place for it
var OUTER_TEXT_WIDTH = 120,
    OUTER_TEXT_HEIGHT = 20,
    OUTER_TEXT_GAP = 3;

/**
 * Whether an element can be drawn as a box or as its icon (ArchiMate 3.2, 3.7):
 * not a note, a container nor a junction.
 *
 * @param {djs.model.Base} element
 *
 * @return {boolean}
 */
export function canHaveFigure(element) {
  return !!element && !element.labelTarget && !!element.businessObject &&
    element.businessObject.type === NODE_ELEMENT && !!getPictoRef(element.type);
}

/**
 * Whether a node is drawn as its icon (am:figure="icon").
 *
 * @param {djs.model.Base} element
 *
 * @return {boolean}
 */
export function isFigureShown(element) {
  return canHaveFigure(element) && element.businessObject.figure === FIGURE_ICON;
}

/**
 * The image of the model that a node shows in place of the icon of its element, in the corner of the
 * box or as the figure: its own (am:imageRef), or the one of the specialization of its element.
 *
 * @param {djs.model.Base} element
 *
 * @return {ModdleElement|undefined}
 */
export function getNodeImage(element) {
  return canHaveFigure(element) ? getShownImage(element.businessObject) : undefined;
}

/**
 * @param {ModdleElement} node of a view
 *
 * @return {ModdleElement|undefined}
 */
export function getShownImage(node) {
  return node.imageRef || getSpecializationImage(node.elementRef);
}

/**
 * The proportions of the figure of a node, drawn or not: width / height.
 *
 * @param {PathMap} pathMap
 * @param {djs.model.Shape} shape
 *
 * @return {number|undefined} nothing: a figure with the name in it follows any size
 */
export function getFigureRatio(pathMap, shape) {
  var image = getNodeImage(shape);

  return image ? getImageRatio(image) : pathMap.getFigureRatio(getPictoRef(shape.type));
}

/**
 * The height of the figure of a node when it takes the place of a box of height 1.
 */
export function getFigureHeightShare(pathMap, shape) {
  return getNodeImage(shape) ? 1 : pathMap.getFigureHeightShare(getPictoRef(shape.type));
}

/**
 * The bounds of a resized figure, with its proportions: the side or the corner in front of the
 * dragged one does not move.
 *
 * @param {Bounds} bounds
 * @param {string} direction the dragged side or corner: n, w, s, e, nw, ne, se, sw
 * @param {number} ratio width / height
 *
 * @return {Bounds}
 */
export function keepRatio(bounds, direction, ratio) {
  var height;

  if (direction === 'n' || direction === 's') {
    height = bounds.height;
  } else if (direction === 'e' || direction === 'w') {
    height = bounds.width / ratio;
  } else {

    // the nearest point of the diagonal
    height = (bounds.width * ratio + bounds.height) / (ratio * ratio + 1);
  }

  height = Math.max(height, MIN_SIZE, MIN_SIZE / ratio);

  var width = height * ratio;

  return {
    x: bounds.x + (bounds.width - width) * getAnchor(direction, 'w', 'e'),
    y: bounds.y + (bounds.height - height) * getAnchor(direction, 'n', 's'),
    width: width,
    height: height
  };
}

// 0: the start does not move, 1: the end does not move, 0.5: the middle does not move
function getAnchor(direction, start, end) {
  return direction.indexOf(start) !== -1 ? 1 : direction.indexOf(end) !== -1 ? 0 : 0.5;
}

/**
 * The place of the name of a figure, from the top left corner of its node: the one of its
 * drawing, or else, from the text position of the node, above the figure, in its middle or under it.
 *
 * @param {PathMap} pathMap
 * @param {djs.model.Shape} shape
 *
 * @return {Object} bounds; outer: the name is 'above' or 'under' the figure
 */
export function getFigureTextBox(pathMap, shape) {
  var box = !getNodeImage(shape) && pathMap.getFigureTextBox(getPictoRef(shape.type), {
    x: 0, y: 0, width: shape.width, height: shape.height
  });

  if (box) {
    return box;
  }

  var width = Math.max(shape.width, OUTER_TEXT_WIDTH),
      x = (shape.width - width) / 2,
      position = shape.style.textPosition;

  if (position === 'top') {
    return { outer: 'above', x: x, y: -OUTER_TEXT_GAP - OUTER_TEXT_HEIGHT, width: width, height: OUTER_TEXT_HEIGHT };
  }

  if (position === 'bottom') {
    return { outer: 'under', x: x, y: shape.height + OUTER_TEXT_GAP, width: width, height: OUTER_TEXT_HEIGHT };
  }

  return { x: x, y: 0, width: width, height: shape.height };
}
