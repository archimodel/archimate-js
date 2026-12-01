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

// the other layers: not offered by the palette yet, but found in imported models
const OTHER_TYPES = typesOf(
  PHYSICAL_ELEMENT_MAP, MOTIVATION_ELEMENT_MAP, IMP_MIG_ELEMENT_MAP, OTHER_ELEMENT_MAP
);

// known gap: no pictogram in PathMap yet, they are drawn as a box with their name
const NO_PICTOGRAM_TYPES = OTHER_TYPES.filter(type => type !== 'ImplementationEvent');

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
    expect(model.views.diagrams.view).toHaveLength(1);
    expect(drawnElements(modeler)).toHaveLength(0);
  });

  it.each([ ...PALETTE_TYPES, ...OTHER_TYPES ])('creates and draws a %s', async type => {
    const modeler = await newModeler();

    const shape = addShape(modeler, type, { x: 200, y: 200 });

    expect(shape.businessObject.elementRef.type).toBe(type);
    expect(modeler.get('elementRegistry').getGraphics(shape)).toBeTruthy();
    expect(modeler.getModel().views.diagrams.view[0].node).toContain(shape.businessObject);
  });

  // remove a type from NO_PICTOGRAM_TYPES once its pictogram exists
  it.each(NO_PICTOGRAM_TYPES)('draws a %s without pictogram yet', async type => {
    const modeler = await newModeler();

    const shape = addShape(modeler, type, { x: 200, y: 200 });

    expect(modeler.get('elementRegistry').getGraphics(shape).querySelectorAll('path')).toHaveLength(0);
  });

  it('nests an element in another one', async () => {
    const modeler = await newModeler();
    const node = addShape(modeler, 'Node', { x: 300, y: 300 });

    const system = addShape(modeler, 'SystemSoftware', { x: 300, y: 300 }, node);

    expect(node.businessObject.node).toContain(system.businessObject);
  });

  it('connects two elements with a relationship', async () => {
    const modeler = await newModeler();
    const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
    const role = addShape(modeler, 'BusinessRole', { x: 400, y: 100 });

    const connection = modeler.get('modeling').connect(actor, role, { type: 'Assignment' });

    expect(connection.source).toBe(actor);
    expect(connection.target).toBe(role);
    expect(modeler.getModel().relationships.relationship).toHaveLength(1);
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
    expect(other.getModel().elements.element).toHaveLength(2);

    const { xml: savedAgain } = await other.saveXML({ format: true });
    expect(savedAgain).toBe(xml);
  });
});
