import { is, CONNECTION_LINE } from './ModelUtil';
import { ARCHIMATE_CONNECTION, RELATIONSHIP_INFLUENCE } from '../metamodel/Concept';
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
  return isLabel(getNameLabel(element));
}

/**
 * The label shape of a connexion or a junction node that shows its label (its name by default).
 * A connexion of an Influence relationship may also have a strength label.
 *
 * @param {djs.model.Base} element
 *
 * @return {djs.model.Shape|undefined}
 */
export function getNameLabel(element) {
  return (element.labels || []).filter(function(label) {
    return !isStrengthLabel(label);
  })[0];
}

/**
 * The label shape that shows the strength of an Influence relationship.
 *
 * @param {djs.model.Base} element
 *
 * @return {djs.model.Shape|undefined}
 */
export function getStrengthLabel(element) {
  return (element.labels || []).filter(isStrengthLabel)[0];
}

export function isStrengthLabel(label) {
  return !!label && label.labelKind === STRENGTH_LABEL;
}

export var STRENGTH_LABEL = 'strength';

/**
 * The strength that a connexion shows: the one of its Influence relationship.
 *
 * @param {djs.model.Base} element
 *
 * @return {string}
 */
export function getStrength(element) {
  return element && element.type === RELATIONSHIP_INFLUENCE && element.typeOption || '';
}

/**
 * Whether a connexion or a junction node shows its label (am:showLabel, true by default).
 *
 * @param {djs.model.Base} element
 *
 * @return {boolean}
 */
export function isLabelShown(element) {
  return !element.businessObject || element.businessObject.showLabel !== false;
}

// the space between the strength and the label of a connexion, above it
export var STRENGTH_LABEL_GAP = 2;

/**
 * The bounds of the strength label of a connexion: at its saved middle (am:strengthX,
 * am:strengthY), else above its label, else above the middle of the connexion.
 *
 * @param {TextRenderer} textRenderer
 * @param {djs.model.Connection} connection
 * @param {Point} [mid] its middle, to keep
 *
 * @return {Bounds}
 */
export function getStrengthBounds(textRenderer, connection, mid) {
  var text = getStrength(connection),
      viewElement = connection.businessObject,
      size = getLabelBounds(textRenderer, connection, { x: 0, y: 0 }, text);

  if (!mid && viewElement.strengthX !== undefined && viewElement.strengthY !== undefined) {
    mid = { x: viewElement.strengthX, y: viewElement.strengthY };
  }

  if (!mid) {
    var nameLabel = getNameLabel(connection),
        center = getWaypointsMid(connection.waypoints);

    mid = nameLabel && !nameLabel.hidden ? {
      x: nameLabel.x + nameLabel.width / 2,
      y: nameLabel.y - STRENGTH_LABEL_GAP - size.height / 2
    } : {
      x: center.x,
      y: center.y - STRENGTH_LABEL_GAP - size.height / 2
    };
  }

  return getLabelBounds(textRenderer, connection, mid, text);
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
