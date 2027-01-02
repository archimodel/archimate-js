import { canHaveFigure, getFigureHeightShare, getFigureRatio, FIGURE_ICON } from '../../../util/FigureUtil';

/**
 * Draw a node as its icon, or as a box (am:figure), and choose its icon: the one of the element or
 * an image of the model (am:imageRef). The node keeps its middle and its height, and takes the
 * proportions of its new figure; an icon with nodes nested in it is large enough to cover the box.
 * A figure with the name in it (a Role) has the size of the box.
 *
 * Context: { shape, figure, image, old }
 *   - figure: 'icon', or nothing for a box
 *   - image: an image of the model; null: the icon of the element; absent: no change
 *   - old: how it was drawn (see getFigure), when something else has changed its image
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
  var shape = context.shape,
      node = shape.businessObject;

  context.oldFigure = node.figure;
  context.oldImage = node.imageRef;
  context.old = context.old || getFigure(this._pathMap, shape);

  setAttribute(node, 'figure', context.figure);

  if ('image' in context) {
    setAttribute(node, 'imageRef', context.image);
  }

  return [ shape ];
};

SetFigureHandler.prototype.revert = function(context) {
  var node = context.shape.businessObject;

  setAttribute(node, 'figure', context.oldFigure);
  setAttribute(node, 'imageRef', context.oldImage);

  return [ context.shape ];
};

SetFigureHandler.prototype.postExecute = function(context) {
  var shape = context.shape,
      current = getFigure(this._pathMap, shape),
      size = this._getSize(shape, context.old, current);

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

  this._moveText(shape, context.old, current);
};

// The name in the middle of a box would be on the drawing of an icon: it goes under it, and comes
// back with the box. Not for a figure with the name in it, nor for a name at the top.
SetFigureHandler.prototype._moveText = function(shape, old, current) {
  if (!old.ratio === !current.ratio) {
    return;
  }

  var from = current.ratio ? 'middle' : 'bottom',
      to = current.ratio ? 'bottom' : 'middle';

  if (shape.style.textPosition === from) {
    this._modeling.updateStyle([ shape ], { textPosition: to });
  }
};

SetFigureHandler.prototype._getSize = function(shape, old, current) {
  var hasNested = !!(shape.attachers && shape.attachers.length),
      size = { width: shape.width, height: shape.height },
      ratio = current.ratio,
      height = shape.height / old.share * current.share;

  if (ratio === old.ratio || (!ratio && hasNested)) {
    return size;
  }

  if (ratio) {
    if (hasNested) {
      height = Math.max(shape.height, shape.width / ratio);
    }

    // at least 10 px wide
    height = Math.max(height, 10 / ratio);
  } else {
    var defaultSize = this._elementFactory._getDefaultSize(shape.type);

    ratio = defaultSize.width / defaultSize.height;
  }

  return { width: Math.round(height * ratio), height: Math.round(height) };
};

// how a node is drawn. ratio: the one of an icon with the name outside of it, nothing for the
// figures that follow any size (a box, a Role); share: its height, for a box of height 1
export function getFigure(pathMap, shape) {
  var isIcon = shape.businessObject.figure === FIGURE_ICON,
      ratio = isIcon ? getFigureRatio(pathMap, shape) : undefined;

  return {
    ratio: ratio,
    share: ratio ? getFigureHeightShare(pathMap, shape) : 1
  };
}

function setAttribute(object, attribute, value) {
  if (value) {
    object[attribute] = value;
  } else {
    delete object[attribute];
  }
}
