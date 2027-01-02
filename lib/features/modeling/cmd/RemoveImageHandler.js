import { getNodeImage } from '../../../util/FigureUtil';
import { getImages } from '../../../util/ImageUtil';
import { getNodes } from '../../../util/UsageUtil';

import { removeFromLibrary } from './AddImageHandler';

/**
 * Remove an image from the library of the model. Its nodes show the icon of their element again,
 * in the open views and in the other ones.
 *
 * Context: { image }
 */
export default function RemoveImageHandler(canvas, elementRegistry, modeling) {
  this._canvas = canvas;
  this._elementRegistry = elementRegistry;
  this._modeling = modeling;
}

RemoveImageHandler.$inject = [ 'canvas', 'elementRegistry', 'modeling' ];

RemoveImageHandler.prototype.canExecute = function(context) {
  return getImages(this._canvas.getRootElement().modelRef).includes(context.image);
};

// the drawn nodes: their figure takes other proportions
RemoveImageHandler.prototype.preExecute = function(context) {
  var modeling = this._modeling;

  this._elementRegistry.filter(function(element) {
    return getNodeImage(element) === context.image;
  }).forEach(function(shape) {
    modeling.setFigure(shape, shape.businessObject.figure, null);
  });
};

RemoveImageHandler.prototype.execute = function(context) {
  var model = context.model = context.model || this._canvas.getRootElement().modelRef;

  context.nodes = getNodes(model).filter(function(node) {
    return node.imageRef === context.image;
  });

  context.nodes.forEach(function(node) {
    delete node.imageRef;
  });

  context.list = model.images;
  context.index = removeFromLibrary(model, 'image', context.image);

  return [];
};

RemoveImageHandler.prototype.revert = function(context) {
  context.model.images = context.list;
  context.list.image.splice(context.index, 0, context.image);

  context.nodes.forEach(function(node) {
    node.imageRef = context.image;
  });

  return [];
};
