import { is, CONNECTION_LINE } from './ModelUtil';
import { ARCHIMATE_CONNECTION } from '../metamodel/Concept';
import { isJunction } from './JunctionUtil';
import { hasFontStyle } from './StyleUtil';
import { getFontFamily, pointsToPixels } from './FontUtil';


export var DEFAULT_LABEL_SIZE = {
  width: 90,
  height: 20
};

// the width of a name, beyond which it goes on several lines
export var LABEL_WIDTH = 150;

// the distance between a junction and the middle of its name, under it
var JUNCTION_LABEL_DISTANCE = 12;

/**
 * Whether the name of an element is drawn as a label of its own, that the user can move:
 * the name of a relationship (not of a line), of a junction.
 *
 * @param {djs.model.Base} element
 *
 * @return {boolean}
 */
export function isLabelExternal(element) {
  if (!element || element.labelTarget) {
    return false;
  }

  if (is(element.businessObject, ARCHIMATE_CONNECTION)) {
    return element.businessObject.type !== CONNECTION_LINE;
  }

  return isJunction(element);
}

/**
 * Returns true if the given element has an external label
 *
 * @param {djs.model.shape} element
 * @return {Boolean} true if has label
 */
export function hasExternalLabel(element) {
  return isLabel(element.label);
}


/**
 * Get the middle of a number of waypoints
 *
 * @param  {Array<Point>} waypoints
 * @return {Point} the mid point
 */
export function getWaypointsMid(waypoints) {

  var mid = waypoints.length / 2 - 1;

  var first = waypoints[Math.floor(mid)];
  var second = waypoints[Math.ceil(mid + 0.01)];

  return {
    x: first.x + (second.x - first.x) / 2,
    y: first.y + (second.y - first.y) / 2
  };
}


/**
 * The default middle of the label of an element: on the middle of a relationship,
 * under a junction.
 *
 * @param {djs.model.Base} element
 *
 * @return {Point}
 */
export function getExternalLabelMid(element) {
  if (element.waypoints) {
    return getWaypointsMid(element.waypoints);
  }

  return {
    x: element.x + element.width / 2,
    y: element.y + element.height + JUNCTION_LABEL_DISTANCE
  };
}

/**
 * The style of the label of an element, after the font of the element.
 *
 * @param {djs.model.Base} labelTarget
 *
 * @return {Object} a text style
 */
export function getLabelStyle(labelTarget) {
  var style = labelTarget.style || {};

  return {
    fill: style.fontColor || DEFAULT_LABEL_COLOR,
    fontFamily: getFontFamily(style.fontName),
    fontSize: pointsToPixels(style.fontSize),
    fontWeight: hasFontStyle(style.fontStyle, 'bold') ? '700' : '500',
    fontStyle: hasFontStyle(style.fontStyle, 'italic') ? 'italic' : 'normal',
    lineHeight: LABEL_LINE_HEIGHT
  };
}

export var DEFAULT_LABEL_COLOR = 'black',
    LABEL_LINE_HEIGHT = 1.2;

/**
 * The options to lay the label of an element out.
 *
 * @param {djs.model.Base} labelTarget
 * @param {number} width the width of the text box
 */
export function getLabelTextOptions(labelTarget, width) {
  return {
    box: { width: width, height: 0 },
    align: 'center-top',
    padding: 0,
    style: getLabelStyle(labelTarget)
  };
}

/**
 * The bounds of the label of an element, around a middle, fitting its text.
 *
 * @param {TextRenderer} textRenderer
 * @param {djs.model.Base} labelTarget
 * @param {Point} mid
 * @param {string} text
 *
 * @return {Bounds}
 */
export function getLabelBounds(textRenderer, labelTarget, mid, text) {
  var dimensions = textRenderer.getDimensions(text || '', getLabelTextOptions(labelTarget, LABEL_WIDTH)),
      width = Math.ceil(dimensions.width),
      height = Math.ceil(dimensions.height);

  return {
    x: Math.round(mid.x - width / 2),
    y: Math.round(mid.y - height / 2),
    width: width,
    height: height
  };
}

/**
 * The saved middle of the label of an element (am:labelX, am:labelY), or its default middle.
 *
 * @param {djs.model.Base} element
 *
 * @return {Point}
 */
export function getLabelMid(element) {
  var viewElement = element.businessObject;

  if (viewElement && viewElement.labelX !== undefined && viewElement.labelY !== undefined) {
    return { x: viewElement.labelX, y: viewElement.labelY };
  }

  return getExternalLabelMid(element);
}

export function isLabel(element) {
  return element && !!element.labelTarget;
}
