/**
 * Conformity to the ArchiMate Model Exchange File Format (The Open Group, XSD 3.1).
 *
 * The tests marked `it.fails` document what archimate-js does not support yet:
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

    it.fails('writes a valid new model', async () => {
      const modeler = createModeler();
      await modeler.createNewModel();

      const { xml } = await modeler.saveXML({ format: true });

      expect(await validate(xml)).toEqual([]);
    });

    it.fails('writes a valid model with elements, relationships and a view', async () => {
      const modeler = createModeler();
      await modeler.importXML(simpleModel);

      const { xml } = await modeler.saveXML({ format: true });

      expect(await validate(xml)).toEqual([]);
    });
  });

  describe('import', () => {

    it.fails.each(EXAMPLES)('opens the Open Group example %s', async (name, xml) => {
      const modeler = createModeler();

      const result = await modeler.importXML(xml);

      expect(result.warnings).toEqual([]);
    });

    it.fails.each(EXAMPLES_WITH_VIEW)('draws the view of %s', async (name, xml, count) => {
      const modeler = createModeler();
      await modeler.importXML(xml);

      expect(drawnElements(modeler)).toHaveLength(count);
    });
  });

  describe('round trip', () => {

    it.fails.each(EXAMPLES)('saves %s as valid XML', async (name, xml) => {
      const modeler = createModeler();
      await modeler.importXML(xml);

      const { xml: saved } = await modeler.saveXML({ format: true });

      expect(await validate(saved)).toEqual([]);
    });
  });
});
