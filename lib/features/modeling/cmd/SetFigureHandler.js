import { canHaveFigure, FIGURE_ICON } from '../../../util/FigureUtil';
import { getPictoRef } from '../../../util/ModelUtil';

/**
 * Draw a node as its icon, or as a box (am:figure). The node keeps its middle and its height,
 * and takes the proportions of its new figure; an icon with nodes nested in it is large enough
 * to cover the box. A figure with the name in it (a Role) has the size of the
 * box.
 *
 * Context: { shape, figure }, figure: 'icon', or nothing for a box
 */
export default function SetFigureHandler(modeling, pathMap, elementFactory) {
  this._modeling = modeling;
  this._pathMap = pathMap;
  this._elementFactory = elementFactory;
}

SetFigureHandler.$inject = [ 'modeling', 'pathMap', 'elementFactory' ];

SetFigureHandler.prototype.canExecute = function(context) {
  return canHaveFigure(context.shape) && (!context.figure || context.figure === FIGURE_ICON);
};

SetFigureHandler.prototype.execute = function(context) {
  context.oldFigure = context.shape.businessObject.figure;

  return setFigure(context.shape, context.figure);
};

SetFigureHandler.prototype.revert = function(context) {
  return setFigure(context.shape, context.oldFigure);
};

SetFigureHandler.prototype.postExecute = function(context) {
  var shape = context.shape,
      size = this._getSize(shape, context.figure);

  // half a pixel to the right for an icon, to the left for a box: a box that becomes an icon,
  // then a box again, does not move
  var roundHalf = function(x) {
    return context.figure ? Math.round(x) : Math.ceil(x - 0.5);
  };

  // always: the connexions stop on the outline of the new figure
  this._modeling.resizeShape(shape, {
    x: roundHalf(shape.x + (shape.width - size.width) / 2),
    y: Math.round(shape.y + (shape.height - size.height) / 2),
    width: size.width,
    height: size.height
  });

  this._moveText(shape, context.figure);
};

// The name in the middle of a box would be on the drawing of an icon: it goes under it, and comes
// back with the box. Not for a figure with the name in it, nor for a name at the top.
SetFigureHandler.prototype._moveText = function(shape, figure) {
  var from = figure ? 'middle' : 'bottom',
      to = figure ? 'bottom' : 'middle';

  if (this._pathMap.getFigureRatio(getPictoRef(shape.type)) && shape.style.textPosition === from) {
    this._modeling.updateStyle([ shape ], { textPosition: to });
  }
};

SetFigureHandler.prototype._getSize = function(shape, figure) {
  var hasNested = !!(shape.attachers && shape.attachers.length),
      height = shape.height,
      ratio = this._pathMap.getFigureRatio(getPictoRef(shape.type)),
      heightShare = this._pathMap.getFigureHeightShare(getPictoRef(shape.type));

  if (!ratio) {
    return { width: shape.width, height: height };
  }

  if (figure) {
    height *= heightShare;

    if (hasNested) {
      height = Math.max(shape.height, shape.width / ratio);
    }

    // at least 10 px wide
    height = Math.max(height, 10 / ratio);
  } else {
    if (hasNested) {
      return { width: shape.width, height: height };
    }

    height /= heightShare;

    var defaultSize = this._elementFactory._getDefaultSize(shape.type);

    ratio = defaultSize.width / defaultSize.height;
  }

  return { width: Math.round(height * ratio), height: Math.round(height) };
};

function setFigure(shape, figure) {
  if (figure) {
    shape.businessObject.figure = figure;
  } else {
    delete shape.businessObject.figure;
  }

  return [ shape ];
}
