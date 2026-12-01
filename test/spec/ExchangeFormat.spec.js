/**
 * Conformity to the ArchiMate Model Exchange File Format (The Open Group, XSD 3.1).
 *
 * The tests marked `it` document what archimate-js does not support yet:
 * each step of the exchange format work turns some of them into plain `it`.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';

import { createContainer, drawnElements } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';
import basicModel from '../fixtures/opengroup/Basic_Model.xml?raw';
import basicModelProperties from '../fixtures/opengroup/Basic_Model_Properties.xml?raw';
import basicModelOrganization from '../fixtures/opengroup/Basic_Model_Organization.xml?raw';
import basicModelMetadata from '../fixtures/opengroup/Basic_Model_Metadata.xml?raw';
import modelView from '../fixtures/opengroup/Model_View.xml?raw';
import testModel from '../fixtures/opengroup/Test_Model.xml?raw';

const EXAMPLES = [
  [ 'Basic_Model', basicModel ],
  [ 'Basic_Model_Properties', basicModelProperties ],
  [ 'Basic_Model_Organization', basicModelOrganization ],
  [ 'Basic_Model_Metadata', basicModelMetadata ],
  [ 'Model_View', modelView ],
  [ 'Test_Model', testModel ]
];

// examples with a diagram, and the number of nodes and connections it draws
const EXAMPLES_WITH_VIEW = [
  [ 'Model_View', modelView, 7 ],
  [ 'Test_Model', testModel, 3 ]
];

function createModeler() {
  return new Modeler({ container: createContainer() });
}

describe('exchange format', () => {

  describe('validator', () => {

    it.each(EXAMPLES)('accepts the Open Group example %s', async (name, xml) => {
      expect(await validate(xml)).toEqual([]);
    });

    it('rejects an invalid model', async () => {
      const errors = await validate(basicModel.replace('xsi:type="BusinessRole"', 'xsi:type="Unknown"'));

      expect(errors).not.toEqual([]);
    });

    it('accepts the ArchiModel textAlign attribute on a node', async () => {
      const xml = modelView
        .replace('xmlns:xsi=', 'xmlns:am="https://archimodel.net/xsd/1.0/" xmlns:xsi=')
        .replace('elementRef="ba1">', 'elementRef="ba1" am:textAlign="center-middle">');

      expect(await validate(xml)).toEqual([]);
    });
  });

  describe('export', () => {

    it('writes a valid new model', async () => {
      const modeler = createModeler();
      await modeler.createNewModel();

      const { xml } = await modeler.saveXML({ format: true });

      expect(await validate(xml)).toEqual([]);
    });

    it('writes a valid model with elements, relationships and a view', async () => {
      const modeler = createModeler();
      await modeler.importXML(simpleModel);

      const { xml } = await modeler.saveXML({ format: true });

      expect(await validate(xml)).toEqual([]);
    });
  });

  describe('edition', () => {

    async function openSimpleModel() {
      const modeler = createModeler();
      await modeler.importXML(simpleModel);
      return modeler;
    }

    function addShape(modeler, type, position) {
      const elementFactory = modeler.get('elementFactory');
      const root = modeler.get('canvas').getRootElement();

      return modeler.get('modeling').createShape(elementFactory.createShape({ type }), position, root, { attach: true });
    }

    async function save(modeler) {
      const { xml } = await modeler.saveXML({ format: true });

      expect(await validate(xml)).toEqual([]);

      return xml;
    }

    it('writes the bendpoints of a connection, not its docking points', async () => {
      const modeler = await openSimpleModel();
      const registry = modeler.get('elementRegistry');
      const assignment = registry.get('view-1-assignment');
      const [ start, end ] = assignment.waypoints;

      modeler.get('modeling').updateWaypoints(assignment, [ start, { x: 250, y: 30 }, end ]);
      const xml = await save(modeler);

      expect(xml).toContain('<bendpoint x="250" y="30" />');

      const other = createModeler();
      await other.importXML(xml);
      expect(other.get('elementRegistry').get('view-1-assignment').waypoints).toHaveLength(3);
    });

    it('shifts a view drawn at negative coordinates', async () => {
      const modeler = await openSimpleModel();
      const actor = modeler.get('elementRegistry').get('view-1-actor');

      modeler.get('modeling').moveShape(actor, { x: -300, y: -200 });
      const xml = await save(modeler);

      expect(actor.businessObject.x).toBeLessThan(0);
      expect(xml).not.toMatch(/ [xy]="-/);
    });

    it('writes the text alignment of a node as am:textAlign', async () => {
      const modeler = await openSimpleModel();
      const actor = modeler.get('elementRegistry').get('view-1-actor');

      modeler.get('modeling').updateStyle(actor, { textAlignment: 'left', textPosition: 'top' });
      const xml = await save(modeler);

      expect(xml).toContain('identifier="view-1-actor" x="40" y="72" w="120" h="55" am:textAlign="left-top"');
    });

    it('writes a note and a line', async () => {
      const modeler = await openSimpleModel();
      const actor = modeler.get('elementRegistry').get('view-1-actor');

      const note = addShape(modeler, 'Label', { x: 100, y: 500 });
      modeler.get('modeling').connect(note, actor, { type: 'Line' });
      const xml = await save(modeler);

      expect(xml).toMatch(/<node xsi:type="Label" identifier="[^"]+"/);
      expect(xml).toMatch(/<connection xsi:type="Line" identifier="[^"]+" source="[^"]+" target="view-1-actor"/);
    });

    it('removes a node and its connections from the view', async () => {
      const modeler = await openSimpleModel();
      const role = modeler.get('elementRegistry').get('view-1-role');

      modeler.get('modeling').removeShape(role);
      const xml = await save(modeler);

      expect(xml).not.toContain('identifier="view-1-role"');
      expect(xml).not.toContain('identifier="view-1-assignment"');
    });

    it('writes a new element and relationship of every kind of model', async () => {
      const modeler = createModeler();
      await modeler.createNewModel();

      const actor = addShape(modeler, 'BusinessActor', { x: 100, y: 100 });
      const role = addShape(modeler, 'BusinessRole', { x: 400, y: 100 });
      modeler.get('modeling').connect(actor, role, { type: 'Assignment' });
      const xml = await save(modeler);

      expect(xml).toMatch(/<element xsi:type="BusinessActor" identifier="id-[^"]+">/);
      expect(xml).toMatch(/<relationship xsi:type="Assignment" identifier="id-[^"]+"/);
    });
  });

  describe('import', () => {

    it.each(EXAMPLES)('opens the Open Group example %s', async (name, xml) => {
      const modeler = createModeler();

      const result = await modeler.importXML(xml);

      expect(result.warnings).toEqual([]);
    });

    it.each(EXAMPLES_WITH_VIEW)('draws the view of %s', async (name, xml, count) => {
      const modeler = createModeler();
      await modeler.importXML(xml);

      expect(drawnElements(modeler)).toHaveLength(count);
    });
  });

  describe('round trip', () => {

    it.each(EXAMPLES)('saves %s as valid XML', async (name, xml) => {
      const modeler = createModeler();
      await modeler.importXML(xml);

      const { xml: saved } = await modeler.saveXML({ format: true });

      expect(await validate(saved)).toEqual([]);
    });
  });
});
