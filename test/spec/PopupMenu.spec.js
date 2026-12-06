import { describe, it, expect } from 'vitest';

import '../../assets/archimate-js.css';

import Modeler from '../../lib/Modeler';

import { createContainer } from '../helper';

async function newModeler() {
  const container = createContainer();

  // the canvas is not at the top left corner of the page, as in ArchiModel
  container.style.margin = '60px 0 0 40px';

  const modeler = new Modeler({ container });
  await modeler.createNewModel();
  return modeler;
}

function addShape(modeler, type, position) {
  const root = modeler.get('canvas').getRootElement();
  return modeler.get('modeling').createShape(
    modeler.get('elementFactory').createShape({ type }), position, root, { attach: true });
}

/** A point of the diagram, in page coordinates */
function toPage(modeler, point) {
  const canvas = modeler.get('canvas');
  const viewbox = canvas.viewbox();
  const rect = canvas.getContainer().getBoundingClientRect();
  return {
    x: rect.left + (point.x - viewbox.x) * viewbox.scale,
    y: rect.top + (point.y - viewbox.y) * viewbox.scale
  };
}

function popupBounds() {
  return document.querySelector('.djs-popup').getBoundingClientRect();
}

describe('popup menus', () => {

  it('opens the relationship menu at the end of the new connection', async () => {
    const modeler = await newModeler();
    modeler.get('canvas').scroll({ dx: -30, dy: -20 });
    const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
    const role = addShape(modeler, 'BusinessRole', { x: 400, y: 100 });
    const connection = modeler.get('modeling').connect(actor, role, { type: 'Association' });

    // as the connect tool does when the mouse is released
    modeler.get('eventBus').fire('connect.ended', { context: { connection }, x: 0, y: 0 });

    const end = toPage(modeler, connection.waypoints[connection.waypoints.length - 1]);
    const bounds = popupBounds();
    expect(bounds.left).toBeCloseTo(end.x, 0);
    expect(bounds.top).toBeCloseTo(end.y + 5, 0);
  });

  it('opens the text menu below the element', async () => {
    const modeler = await newModeler();
    const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });

    modeler.get('contextPadProvider').openTextPopupMenu({ x: 0, y: 0 }, [ actor ]);

    const corner = toPage(modeler, { x: actor.x + actor.width, y: actor.y + actor.height });
    const bounds = popupBounds();
    expect(bounds.left).toBeCloseTo(corner.x, 0);
    expect(bounds.top).toBeCloseTo(corner.y + 5, 0);
  });
});
