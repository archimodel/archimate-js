import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { getConceptProperties } from '../../lib/util/ModelUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';
import basicModelProperties from '../fixtures/opengroup/Basic_Model_Properties.xml?raw';

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml);
  return modeler;
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });

  expect(await validate(xml)).toEqual([]);

  return xml;
}

function elementOf(modeler, nodeId) {
  return modeler.get('elementRegistry').get(nodeId).businessObject.elementRef;
}

describe('properties', () => {

  it('reads the properties of the Open Group example', async () => {
    const modeler = await open(basicModelProperties);
    const model = modeler.getModel();

    expect(getConceptProperties(model)).toEqual([ { name: 'User Property', value: 'A new property value' } ]);
    expect(getConceptProperties(model.elements.element[0])).toEqual([ { name: 'Cost', value: '4000' } ]);
  });

  it('keeps the properties of the Open Group example when saving', async () => {
    const modeler = await open(basicModelProperties);

    const xml = await save(modeler);

    expect(xml).toContain('<property propertyDefinitionRef="propdef-1">');
    expect(xml).toContain('<propertyDefinition identifier="propdef-2" type="string">');
  });

  it('adds properties to an element, sharing definitions by name', async () => {
    const modeler = await open(simpleModel);
    const modeling = modeler.get('modeling');

    modeling.updateConceptProperties(elementOf(modeler, 'view-1-actor'), [
      { name: 'Owner', value: 'Sales' },
      { name: 'Cost', value: '10' }
    ]);
    modeling.updateConceptProperties(elementOf(modeler, 'view-1-role'), [ { name: 'Owner', value: 'HR' } ]);

    const xml = await save(modeler);

    expect(modeler.getModel().propertyDefinitions.propertyDefinition.map(d => d.name)).toEqual([ 'Owner', 'Cost' ]);
    expect(getConceptProperties(elementOf(modeler, 'view-1-role'))).toEqual([ { name: 'Owner', value: 'HR' } ]);

    // and they come back when the model is opened again
    const other = await open(xml);
    expect(getConceptProperties(elementOf(other, 'view-1-actor'))).toEqual([
      { name: 'Owner', value: 'Sales' },
      { name: 'Cost', value: '10' }
    ]);
  });

  it('adds properties to a relationship, the model and a view', async () => {
    const modeler = await open(simpleModel);
    const modeling = modeler.get('modeling');
    const model = modeler.getModel();
    const relationship = modeler.get('elementRegistry').get('view-1-assignment').businessObject.relationshipRef;

    modeling.updateConceptProperties(relationship, [ { name: 'Since', value: '2024' } ]);
    modeling.updateConceptProperties(model, [ { name: 'Status', value: 'Draft' } ]);
    modeling.updateConceptProperties(model.views.diagrams.view[0], [ { name: 'Audience', value: 'IT' } ]);

    await save(modeler);

    expect(getConceptProperties(relationship)).toEqual([ { name: 'Since', value: '2024' } ]);
    expect(getConceptProperties(model)).toEqual([ { name: 'Status', value: 'Draft' } ]);
  });

  it('removes the properties of an element and ignores properties without name', async () => {
    const modeler = await open(simpleModel);
    const modeling = modeler.get('modeling');
    const actor = elementOf(modeler, 'view-1-actor');

    modeling.updateConceptProperties(actor, [ { name: 'Owner', value: 'Sales' } ]);
    modeling.updateConceptProperties(actor, [ { name: '  ', value: 'lost' } ]);

    expect(actor.properties).toBeUndefined();
    await save(modeler);
  });

  it('undoes and redoes a change of properties', async () => {
    const modeler = await open(simpleModel);
    const actor = elementOf(modeler, 'view-1-actor');
    const commandStack = modeler.get('commandStack');

    const before = await save(modeler);

    modeler.get('modeling').updateConceptProperties(actor, [ { name: 'Owner', value: 'Sales' } ]);
    commandStack.undo();

    expect(getConceptProperties(actor)).toEqual([]);
    expect(await save(modeler)).toBe(before);

    commandStack.redo();
    expect(getConceptProperties(actor)).toEqual([ { name: 'Owner', value: 'Sales' } ]);
    await save(modeler);
  });
});
