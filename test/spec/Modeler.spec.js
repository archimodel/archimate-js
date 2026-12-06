import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import {
  STRATEGY_ELEMENT_MAP, BUSINESS_ELEMENT_MAP, APPLICATION_ELEMENT_MAP, TECHNOLOGY_ELEMENT_MAP,
  PHYSICAL_ELEMENT_MAP, MOTIVATION_ELEMENT_MAP, IMP_MIG_ELEMENT_MAP, OTHER_ELEMENT_MAP, getTypeName
} from '../../lib/util/ModelUtil';

import { createContainer, drawnElements } from '../helper';
import { validate } from '../xsd';

function typesOf(...layers) {
  return layers.flatMap(layer => [ ...layer.keys() ]);
}

// every ArchiMate 3.2 element type, all offered by the palette
const ELEMENT_TYPES = typesOf(
  STRATEGY_ELEMENT_MAP, BUSINESS_ELEMENT_MAP, APPLICATION_ELEMENT_MAP, TECHNOLOGY_ELEMENT_MAP,
  PHYSICAL_ELEMENT_MAP, MOTIVATION_ELEMENT_MAP, IMP_MIG_ELEMENT_MAP, OTHER_ELEMENT_MAP
);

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

  it.each(ELEMENT_TYPES)('creates and draws a %s', async type => {
    const modeler = await newModeler();

    const shape = addShape(modeler, type, { x: 200, y: 200 });

    expect(shape.businessObject.elementRef.type).toBe(type);
    expect(modeler.get('elementRegistry').getGraphics(shape)).toBeTruthy();
    expect(modeler.getModel().views.diagrams.view[0].node).toContain(shape.businessObject);
  });

  it.each(ELEMENT_TYPES)('draws the pictogram of a %s', async type => {
    const modeler = await newModeler();

    const shape = addShape(modeler, type, { x: 200, y: 200 });

    expect(modeler.get('elementRegistry').getGraphics(shape).querySelectorAll('path').length).toBeGreaterThan(0);
  });

  it.each(ELEMENT_TYPES)('offers a %s in the palette', async type => {
    const modeler = await newModeler();
    const entries = modeler.get('palette').getEntries();

    const entry = Object.values(entries).find(e => e.title === 'Create ' + getTypeName(type));

    expect(entry).toBeTruthy();
  });

  it.each([ ...MOTIVATION_ELEMENT_MAP.keys() ])('draws a %s with cut corners', async type => {
    const modeler = await newModeler();

    const shape = addShape(modeler, type, { x: 200, y: 200 });
    const outline = modeler.get('elementRegistry').getGraphics(shape).querySelector('.djs-visual > :first-child');

    expect(outline.tagName).toBe('path');
    expect(outline.getAttribute('d')).toMatch(/^M10,0/);
  });

  it('draws a Grouping with a dashed border', async () => {
    const modeler = await newModeler();

    const shape = addShape(modeler, 'Grouping', { x: 200, y: 200 });
    const outline = modeler.get('elementRegistry').getGraphics(shape).querySelector('.djs-visual > rect');

    expect(outline.style.strokeDasharray || outline.getAttribute('stroke-dasharray')).toMatch(/6/);
  });

  it('draws a Location with a solid border', async () => {
    const modeler = await newModeler();

    const shape = addShape(modeler, 'Location', { x: 200, y: 200 });
    const outline = modeler.get('elementRegistry').getGraphics(shape).querySelector('.djs-visual > rect');

    expect(outline.getAttribute('stroke-dasharray')).toBeNull();
  });

  it('colors a new Location in light pink', async () => {
    const modeler = await newModeler();

    const shape = addShape(modeler, 'Location', { x: 200, y: 200 });

    expect(shape.style.fillColor).toBe('#EAD2E3');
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

  it.each([
    [ 'Requirement', 'Goal', 'Realization' ],
    [ 'Stakeholder', 'Driver', 'Association' ],
    [ 'WorkPackage', 'Deliverable', 'Realization' ],
    [ 'Plateau', 'Gap', 'Association' ],
    [ 'Equipment', 'Facility', 'Assignment' ],
    [ 'Location', 'Facility', 'Aggregation' ]
  ])('connects a %s to a %s', async (sourceType, targetType, relationshipType) => {
    const modeler = await newModeler();
    const rules = modeler.get('archimateRules');
    const source = addShape(modeler, sourceType, { x: 100, y: 100 });
    const target = addShape(modeler, targetType, { x: 400, y: 100 });

    expect(rules.canConnect(source, target)).toBeTruthy();

    const connection = modeler.get('modeling').connect(source, target, { type: relationshipType });

    expect(connection.businessObject.relationshipRef.type).toBe(relationshipType);
    const { xml } = await modeler.saveXML();
    expect(await validate(xml)).toEqual([]);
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

  describe('append a Note from the context pad', () => {

    function viewNodes(modeler) {
      return modeler.get('canvas').getRootElement().businessObject.node;
    }

    function append(modeler, source) {
      const shape = modeler.get('elementFactory').createShape({ type: 'Label' });
      return modeler.get('autoPlace').append(source, shape);
    }

    /** A mouse event at the given point of the canvas */
    function canvasEvent(modeler, point) {
      const rect = modeler.get('canvas').getContainer().getBoundingClientRect();
      return new MouseEvent('mousemove', { clientX: rect.left + point.x, clientY: rect.top + point.y });
    }

    async function reopen(modeler) {
      const { xml } = await modeler.saveXML({ format: true });
      expect(await validate(xml)).toEqual([]);

      const other = new Modeler({ container: createContainer() });
      await other.importXML(xml);
      return drawnElements(other).map(element => element.type).sort();
    }

    it('saves a Note appended by a click', async () => {
      const modeler = await newModeler();
      const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });

      const note = append(modeler, actor);

      expect(viewNodes(modeler)).toContain(note.businessObject);
      expect(await reopen(modeler)).toEqual([ 'BusinessActor', 'Label', 'Line' ]);
    });

    it('saves a Note appended by a drag', async () => {
      const modeler = await newModeler();
      const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
      const canvas = modeler.get('canvas'), dragging = modeler.get('dragging');
      const root = canvas.getRootElement();
      dragging.setOptions({ manual: true });

      const note = modeler.get('elementFactory').createShape({ type: 'Label' });
      modeler.get('create').start(canvasEvent(modeler, { x: 100, y: 100 }), note, { source: actor });
      dragging.hover({ element: root, gfx: canvas.getGraphics(root) });
      dragging.move(canvasEvent(modeler, { x: 400, y: 300 }));
      dragging.end();

      expect(viewNodes(modeler)).toContain(note.businessObject);
      expect(await reopen(modeler)).toEqual([ 'BusinessActor', 'Label', 'Line' ]);
    });

    it('removes the appended Note from the view on undo', async () => {
      const modeler = await newModeler();
      const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
      const note = append(modeler, actor);

      modeler.get('commandStack').undo();
      expect(viewNodes(modeler)).not.toContain(note.businessObject);

      modeler.get('commandStack').redo();
      expect(viewNodes(modeler)).toContain(note.businessObject);
    });
  });
});
