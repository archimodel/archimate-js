import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import {
  STRATEGY_ELEMENT_MAP, BUSINESS_ELEMENT_MAP, APPLICATION_ELEMENT_MAP, TECHNOLOGY_ELEMENT_MAP,
  PHYSICAL_ELEMENT_MAP, MOTIVATION_ELEMENT_MAP, IMP_MIG_ELEMENT_MAP, OTHER_ELEMENT_MAP
} from '../../lib/util/ModelUtil';

import { createContainer, drawnElements } from '../helper';

function typesOf(...layers) {
  return layers.flatMap(layer => [ ...layer.keys() ]);
}

// the layers offered by the palette
const PALETTE_TYPES = typesOf(
  STRATEGY_ELEMENT_MAP, BUSINESS_ELEMENT_MAP, APPLICATION_ELEMENT_MAP, TECHNOLOGY_ELEMENT_MAP
);

// drawn, but not offered by the palette
const OTHER_DRAWABLE_TYPES = [ 'ImplementationEvent' ];

// known gap: no pictogram in PathMap yet, so these elements cannot be drawn
// (not offered by the palette, but a model imported with them would fail)
const UNDRAWABLE_TYPES = typesOf(
  PHYSICAL_ELEMENT_MAP, MOTIVATION_ELEMENT_MAP, IMP_MIG_ELEMENT_MAP, OTHER_ELEMENT_MAP
).filter(type => !OTHER_DRAWABLE_TYPES.includes(type));

async function newModeler() {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.createNewModel();
  return modeler;
}

function addShape(modeler, type, position, parent) {
  const elementFactory = modeler.get('elementFactory');
  const modeling = modeler.get('modeling');
  const root = modeler.get('canvas').getRootElement();
  // attach: as the palette does, the node is added to the view (or to its parent node)
  return modeling.createShape(elementFactory.createShape({ type }), position, parent || root, { attach: true });
}

describe('Modeler', () => {

  it('creates a new model with an empty view', async () => {
    const modeler = await newModeler();

    const model = modeler.getModel();
    expect(model.id).toBeTruthy();
    expect(model.views.diagrams.viewsList).toHaveLength(1);
    expect(drawnElements(modeler)).toHaveLength(0);
  });

  it.each([ ...PALETTE_TYPES, ...OTHER_DRAWABLE_TYPES ])('creates and draws a %s', async type => {
    const modeler = await newModeler();

    const shape = addShape(modeler, type, { x: 200, y: 200 });

    expect(shape.businessObject.elementRef.type).toBe(type);
    expect(modeler.get('elementRegistry').getGraphics(shape)).toBeTruthy();
    expect(modeler.getModel().views.diagrams.viewsList[0].viewElements).toContain(shape.businessObject);
  });

  // remove a type from UNDRAWABLE_TYPES once its pictogram exists
  it.fails.each(UNDRAWABLE_TYPES)('cannot draw a %s yet', async type => {
    const modeler = await newModeler();

    addShape(modeler, type, { x: 200, y: 200 });
  });

  it('nests an element in another one', async () => {
    const modeler = await newModeler();
    const node = addShape(modeler, 'Node', { x: 300, y: 300 });

    const system = addShape(modeler, 'SystemSoftware', { x: 300, y: 300 }, node);

    expect(node.businessObject.nodes).toContain(system.businessObject);
  });

  it('connects two elements with a relationship', async () => {
    const modeler = await newModeler();
    const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
    const role = addShape(modeler, 'BusinessRole', { x: 400, y: 100 });

    const connection = modeler.get('modeling').connect(actor, role, { type: 'Assignment' });

    expect(connection.source).toBe(actor);
    expect(connection.target).toBe(role);
    expect(modeler.getModel().relationshipsNode.relationships).toHaveLength(1);
  });

  it('saves a model that it can open again unchanged', async () => {
    const modeler = await newModeler();
    const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
    const role = addShape(modeler, 'BusinessRole', { x: 400, y: 100 });
    modeler.get('modeling').connect(actor, role, { type: 'Assignment' });

    const { xml } = await modeler.saveXML({ format: true });

    const other = new Modeler({ container: createContainer() });
    await other.importXML(xml);
    expect(drawnElements(other)).toHaveLength(3);
    expect(other.getModel().elementsNode.baseElements).toHaveLength(2);

    const { xml: savedAgain } = await other.saveXML({ format: true });
    expect(savedAgain).toBe(xml);
  });
});
