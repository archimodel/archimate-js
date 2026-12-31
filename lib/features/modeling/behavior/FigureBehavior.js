import { isFigureShown, keepRatio } from '../../../util/FigureUtil';
import { getPictoRef } from '../../../util/ModelUtil';

// after Resize (1000) computes the new bounds, before ResizePreview (500) draws them
var PRIORITY = 750;

/**
 * A node drawn as its icon keeps the proportions of its figure when it is resized (not a
 * figure with the name in it, as a Role: it follows any size).
 */
export default function FigureBehavior(eventBus, pathMap) {
  eventBus.on('resize.move', PRIORITY, function(event) {
    var context = event.context,
        shape = context.shape,
        ratio = isFigureShown(shape) && pathMap.getFigureRatio(getPictoRef(shape.type));

    if (ratio) {
      context.newBounds = keepRatio(context.newBounds, context.direction, ratio);
    }
  });
}

FigureBehavior.$inject = [ 'eventBus', 'pathMap' ];
