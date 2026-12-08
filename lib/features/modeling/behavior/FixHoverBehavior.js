import { NOTE } from '../../../util/ModelUtil';

var HIGH_PRIORITY = 1500;


/**
 * Correct hover targets when creating or moving shapes: the view is the target,
 * except over a node, which the shape is nested in (see ArchimateRules.canAttach).
 *
 * The view is the target:
 * - of a label (the name of a relationship or of a junction), moved freely;
 * - over a connexion, a label or a note, which cannot hold a node.
 *
 * @param {ElementRegistry} elementRegistry
 * @param {EventBus} eventBus
 * @param {Canvas} canvas
 */
export default function FixHoverBehavior(elementRegistry, eventBus, canvas) {

  eventBus.on([
    'create.hover',
    'create.move',
    'create.end',
    'shape.move.hover',
    'shape.move.move',
    'shape.move.end'
  ], HIGH_PRIORITY, function(event) {
    var context = event.context,
        shape = context.shape || event.shape,
        hover = event.hover;

    var rootElement = canvas.getRootElement();

    if (!hover || hover === rootElement) {
      return;
    }

    var toRoot = (shape && shape.labelTarget) ||
      hover.waypoints ||
      hover.labelTarget ||
      hover.type === NOTE;

    if (toRoot) {
      event.hover = rootElement;
      event.hoverGfx = elementRegistry.getGraphics(event.hover);
    }
  });

}

FixHoverBehavior.$inject = [
  'elementRegistry',
  'eventBus',
  'canvas'
];
