import { afterEach, describe, it, expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Modeler from '../../lib/Modeler';
import NavigatedViewer from '../../lib/NavigatedViewer';
import ModelPanelModule from '../../lib/features/model-panel';
import { getNodeImage } from '../../lib/util/FigureUtil';
import { cleanSVG } from '../../lib/util/ImageUtil';
import { getNameLabel } from '../../lib/util/LabelUtil';
import { getConceptProperties, getPropertyUses } from '../../lib/util/ModelUtil';

import {
  getConceptSpecializations,
  getReplacedValues,
  getSpecializationProperties,
  getSpecializations
} from '../../lib/util/SpecializationUtil';

import '../../assets/properties-panel.css';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

const WIDE = cleanSVG('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20" fill="red"/></svg>');

async function open(xml = simpleModel) {
  const diagram = new Modeler({ container: createContainer() });

  await diagram.importXML(xml);

  const elementRegistry = diagram.get('elementRegistry'),
        actor = elementRegistry.get('view-1-actor'),
        connection = elementRegistry.find((element) => element.waypoints && element.businessObject.relationshipRef);

  return {
    diagram,
    actor,
    connection,
    concept: actor.businessObject.elementRef,
    relationship: connection.businessObject.relationshipRef,
    model: diagram.getModel(),
    modeling: diagram.get('modeling'),
    commandStack: diagram.get('commandStack'),
    specializations: diagram.get('specializations'),
    text: (element) => [ ...elementRegistry.getGraphics(element).querySelectorAll('.djs-visual tspan') ].map((line) => line.textContent),
    async save() {
      const { xml } = await diagram.saveXML({ format: true });
      expect(await validate(xml)).toEqual([]);
      return xml;
    }
  };
}

describe('specializations', () => {

  it('are saved, read again and undone', async () => {
    const { specializations, modeling, model, concept, relationship, commandStack, save } = await open(),
          before = await save();

    modeling.createProperty({ name: 'Hosting', type: 'string' });

    const person = specializations.add(concept.type, ' Person '),
          material = specializations.add(relationship.type, 'Material');

    specializations.setProperties(person, [
      { name: 'Hosting', values: [ 'Cloud <1> & "2"' ], locked: true }
    ]);
    specializations.setImage(person, modeling.addImage({ name: 'a', content: WIDE }));
    specializations.assign(concept, person);
    specializations.assign(relationship, material);

    const xml = await save();

    expect(xml).toContain(`am:specializationRefs="${ person.id }"`);

    const again = await open(xml),
          [ read ] = getSpecializations(again.model);

    expect(read).toMatchObject({ name: 'Person', type: concept.type });
    expect(read.imageRef.name).toBe('a');
    expect(getSpecializationProperties(read)).toMatchObject([ { name: 'Hosting', values: [ 'Cloud <1> & "2"' ], locked: true } ]);
    expect(getConceptSpecializations(again.concept)).toEqual([ read ]);
    expect(await again.save()).toBe(xml);

    while (commandStack.canUndo()) {
      commandStack.undo();
    }

    expect(model.specializations).toBeUndefined();
    expect(await save()).toBe(before);

    while (commandStack.canRedo()) {
      commandStack.redo();
    }

    expect(await save()).toBe(xml);
  });

  it('have a name of their own in their type, and only specialize this type', async () => {
    const { specializations, concept, relationship } = await open();
    const person = specializations.add(concept.type, 'Person');

    expect(() => specializations.add(concept.type, 'Person')).toThrow();
    expect(() => specializations.add(concept.type, ' ')).toThrow();
    expect(() => specializations.assign(relationship, person)).toThrow();

    specializations.add(relationship.type, 'Person');
    specializations.rename(person, 'Person');
  });

  it('give their values: the locked ones replace, the others only complete', async () => {
    const { specializations, modeling, concept, commandStack } = await open();

    [ 'Hosting', 'Level', 'Owner' ].forEach((name) => modeling.createProperty({ name, type: 'string' }));
    modeling.updateConceptProperties(concept, [
      { name: 'Hosting', value: 'Internal' }, { name: 'Level', value: 'High' }
    ]);

    const person = specializations.add(concept.type, 'Person'),
          properties = [
            { name: 'Hosting', values: [ 'Cloud' ], locked: true },
            { name: 'Level', values: [ 'Low' ], locked: false },
            { name: 'Owner', values: [ 'Ann' ], locked: false }
          ],
          values = () => getConceptProperties(concept).map(({ name, value }) => name + '=' + value);

    specializations.setProperties(person, properties);
    expect(getReplacedValues([ concept ], properties)).toMatchObject([ { name: 'Hosting', oldValues: [ 'Internal' ], values: [ 'Cloud' ] } ]);

    specializations.assign(concept, person);
    expect(values()).toEqual([ 'Hosting=Cloud', 'Level=High', 'Owner=Ann' ]);

    // one step
    commandStack.undo();
    expect(values()).toEqual([ 'Hosting=Internal', 'Level=High' ]);
    commandStack.redo();

    // a locked value cannot be changed nor removed on the object, the others can
    modeling.updateConceptProperties(concept, [ { name: 'Hosting', value: 'Other' }, { name: 'Owner', value: 'Bob' } ]);
    expect(values()).toEqual([ 'Hosting=Cloud', 'Owner=Bob' ]);
    modeling.updateConceptProperties(concept, [ { name: 'Owner', value: 'Bob' } ]);
    expect(values()).toEqual([ 'Owner=Bob', 'Hosting=Cloud' ]);

    // changed in the specialization: the locked value follows
    specializations.setProperties(person, [
      { name: 'Hosting', values: [ 'Edge' ], locked: true }, { name: 'Owner', values: [ 'Eve' ], locked: false }
    ]);
    expect(values()).toEqual([ 'Owner=Bob', 'Hosting=Edge' ]);

    // locked later
    specializations.setProperties(person, [
      { name: 'Hosting', values: [ 'Edge' ], locked: false }, { name: 'Owner', values: [ 'Eve' ], locked: true }
    ]);
    expect(values()).toEqual([ 'Owner=Eve', 'Hosting=Edge' ]);

    // without its specialization, the object keeps its values and can change them
    specializations.assign(concept, null);
    modeling.updateConceptProperties(concept, [ { name: 'Owner', value: 'Zoe' } ]);
    expect(values()).toEqual([ 'Owner=Zoe' ]);
  });

  it('follow the properties of the model', async () => {
    const { specializations, modeling, model, concept, save } = await open();
    const person = specializations.add(concept.type, 'Person');

    modeling.createProperty({ name: 'Hosting', type: 'string' });
    specializations.setProperties(person, [ { name: 'Hosting', values: [ 'Cloud' ], locked: true } ]);
    specializations.assign(concept, person);
    expect(getPropertyUses(model).find(({ name }) => name === 'Hosting').count).toBe(2);

    modeling.renameProperty('Hosting', 'Host');
    expect(getSpecializationProperties(person)[0].name).toBe('Host');

    modeling.removeProperty('Host');
    expect(getSpecializationProperties(person)).toEqual([]);
    expect(getConceptProperties(concept)).toEqual([]);
    await save();
  });

  it('are written above the name of a node, and hidden with its eye', async () => {
    const { specializations, modeling, actor, concept, text, commandStack, save } = await open();
    const name = text(actor).join(' '),
          person = specializations.add(concept.type, 'Person');

    specializations.assign(concept, person);
    expect(text(actor)[0]).toBe('«Person»');
    expect(text(actor).slice(1).join(' ')).toBe(name);

    specializations.rename(person, 'Human');
    expect(text(actor)[0]).toBe('«Human»');

    // a label takes the place of the name only
    modeling.updateViewLabel(actor, 'Label');
    expect(text(actor)).toEqual([ '«Human»', 'Label' ]);

    specializations.setVisible(actor, false);
    expect(text(actor)).toEqual([ 'Label' ]);
    expect(await save()).toContain('am:showSpecialization="false"');

    commandStack.undo();
    expect(text(actor)).toEqual([ '«Human»', 'Label' ]);
    expect(await save()).not.toContain('showSpecialization');
  });

  it('are written on a connexion, with or without a name', async () => {
    const { diagram, specializations, modeling, connection, relationship, text, commandStack, save } = await open();

    modeling.updateName(connection, null);
    expect(getNameLabel(connection)).toBeUndefined();

    const material = specializations.add(relationship.type, 'Material');
    specializations.assign(relationship, material);
    expect(text(getNameLabel(connection))).toEqual([ '«Material»' ]);

    const { height, width } = getNameLabel(connection);
    modeling.updateName(connection, 'parts');
    expect(text(getNameLabel(connection))).toEqual([ '«Material»', 'parts' ]);
    expect(getNameLabel(connection).height).toBeGreaterThan(height);

    // read again with the same size
    const again = await open(await save());
    expect(getNameLabel(again.connection)).toMatchObject({ height: getNameLabel(connection).height });

    modeling.updateName(connection, null);
    specializations.rename(material, 'Material flow');
    expect(getNameLabel(connection).width).toBeGreaterThan(width);

    specializations.setVisible(connection, false);
    expect(getNameLabel(connection)).toBeUndefined();
    commandStack.undo();
    expect(text(getNameLabel(connection))).toEqual([ '«Material flow»' ]);

    // another type: no specialization any more
    const type = connection.type === 'Association' ? 'Flow' : 'Association';
    modeling.replaceRelationshipType(connection, type);
    expect(getNameLabel(connection)).toBeUndefined();
    commandStack.undo();
    expect(text(getNameLabel(connection))).toEqual([ '«Material flow»' ]);
    expect(diagram.get('elementRegistry').getGraphics(connection)).toBeTruthy();
  });

  it('give their image, unless the node has its own', async () => {
    const { specializations, modeling, actor, concept, commandStack, save } = await open();
    const person = specializations.add(concept.type, 'Person'),
          image = modeling.addImage({ name: 'a', content: WIDE }),
          other = modeling.addImage({ name: 'b', content: WIDE.replace('red', 'blue') });

    modeling.setFigure(actor, 'icon');
    const size = { width: actor.width, height: actor.height };

    specializations.assign(concept, person);
    expect(actor).toMatchObject(size);

    // the figure takes the proportions of the image
    specializations.setImage(person, image);
    expect(getNodeImage(actor)).toBe(image);
    expect(actor.width / actor.height).toBeCloseTo(2, 1);

    modeling.setFigure(actor, 'icon', other);
    expect(getNodeImage(actor)).toBe(other);
    modeling.setFigure(actor, 'icon', null);
    expect(getNodeImage(actor)).toBe(image);

    // removed from the library
    const before = await save();
    modeling.removeImage(image);
    expect(person.imageRef).toBeUndefined();
    expect(getNodeImage(actor)).toBeUndefined();
    await save();
    commandStack.undo();
    expect(await save()).toBe(before);
  });

  it('leave the values when they are removed', async () => {
    const { specializations, modeling, model, actor, concept, text, commandStack, save } = await open();
    const person = specializations.add(concept.type, 'Person');

    modeling.createProperty({ name: 'Hosting', type: 'string' });
    specializations.setProperties(person, [ { name: 'Hosting', values: [ 'Cloud' ], locked: true } ]);
    specializations.assign(concept, person);

    const before = await save();

    specializations.remove(person);
    expect(getSpecializations(model)).toEqual([]);
    expect(concept.specializationRefs).toBeUndefined();
    expect(getConceptProperties(concept)).toEqual([ { name: 'Hosting', value: 'Cloud' } ]);
    expect(text(actor)[0]).not.toContain('«');
    expect(await save()).not.toContain('am:specialization');

    commandStack.undo();
    expect(await save()).toBe(before);
    expect(text(actor)[0]).toBe('«Person»');
  });
});

describe('specializations in the panels', () => {

  const manager = () => document.querySelector('.ajs-specializations-manager'),
        entry = () => document.querySelector('[data-entry-id="specialization"]'),
        withText = (parent, text) => [ ...parent.querySelectorAll('button, [role="option"]') ].find((node) => node.textContent.trim() === text);

  async function select(Type = Modeler) {
    const diagram = new Type({
      container: createContainer(),
      additionalModules: [ ModelPanelModule ],
      debounceInput: false,
      modelPanel: { parent: createContainer() },
      propertiesPanel: { parent: createContainer() }
    });

    await diagram.importXML(simpleModel);

    const actor = diagram.get('elementRegistry').get('view-1-actor');

    diagram.get('selection').select(actor);
    await expect.poll(entry).toBeTruthy();

    return { diagram, actor, concept: actor.businessObject.elementRef, specializations: diagram.get('specializations', false), modeling: diagram.get('modeling', false) };
  }

  afterEach(async () => {
    manager()?.querySelector('.bio-properties-panel-popup__close').click();
    await expect.poll(manager).toBeNull();
  });

  it('are created in the manager, beside the list', async () => {
    const { diagram, concept } = await select();

    await userEvent.click(entry().querySelector('[title="Specializations manager"]'));
    await expect.poll(manager).toBeTruthy();

    const name = manager().querySelector('input[aria-label="Name"]');

    await userEvent.click(withText(manager(), 'Create'));
    await expect.poll(() => manager().querySelector('[role="alert"]')).toBeTruthy();

    await userEvent.fill(name, 'Person');
    await userEvent.click(withText(manager(), 'Create'));
    await expect.poll(() => manager().querySelectorAll('li[data-specialization-id]').length).toBe(1);

    const [ person ] = getSpecializations(diagram.getModel()),
          list = manager().querySelector('.ajs-specializations-list').getBoundingClientRect(),
          details = manager().querySelector('.ajs-specialization-details').getBoundingClientRect();

    expect([ person.name, person.type ]).toEqual([ 'Person', concept.type ]);
    expect(details.left).toBeGreaterThanOrEqual(list.right);
    expect(details.top).toBe(list.top);
  });

  it('are given in General, with an eye to show their name', async () => {
    const { actor, concept, specializations } = await select(),
          person = specializations.add(concept.type, 'Person'),
          eye = () => entry().querySelector('.ajs-specialization-eye');

    expect(eye().disabled).toBe(true);

    await userEvent.click(entry().querySelector('.ajs-select'));
    await expect.poll(() => withText(document, 'Person')).toBeTruthy();
    await userEvent.click(withText(document, 'Person'));
    await expect.poll(() => getConceptSpecializations(concept)).toEqual([ person ]);
    await expect.poll(() => eye().disabled).toBe(false);

    await userEvent.click(eye());
    await expect.poll(() => eye().getAttribute('aria-pressed')).toBe('false');
    expect(actor.businessObject.showSpecialization).toBe(false);
  });

  it('ask before a locked value replaces another one', async () => {
    const { diagram, concept, specializations, modeling } = await select(),
          person = specializations.add(concept.type, 'Person'),
          hosting = () => getConceptProperties(concept).find(({ name }) => name === 'Hosting')?.value,
          lock = () => manager().querySelector('.ajs-specialization-lock'),
          question = () => manager().querySelector('.ajs-replaced-values');

    modeling.createProperty({ name: 'Hosting', type: 'string' });
    modeling.updateConceptProperties(concept, [ { name: 'Hosting', value: 'Local' } ]);
    specializations.setProperties(person, [ { name: 'Hosting', values: [ 'Cloud' ], locked: false } ]);
    specializations.assign(concept, person);

    await userEvent.click(entry().querySelector('[title="Specializations manager"]'));
    await expect.poll(() => manager() && lock()).toBeTruthy();

    await userEvent.click(lock());
    await expect.poll(question).toBeTruthy();
    expect(question().textContent).toContain('Local → Cloud');

    await userEvent.click(withText(question(), 'Cancel'));
    await expect.poll(question).toBeNull();
    expect(hosting()).toBe('Local');

    await userEvent.click(lock());
    await expect.poll(question).toBeTruthy();
    await userEvent.click(withText(question(), 'Replace'));
    await expect.poll(hosting).toBe('Cloud');

    // read-only in Details, until an undo
    await expect.poll(() => document.querySelector('.ajs-property-locked')).toBeTruthy();
    diagram.get('commandStack').undo();
    await expect.poll(() => document.querySelector('.ajs-property-locked')).toBeNull();
    expect(hosting()).toBe('Local');
  });

  it('are read-only in a Viewer', async () => {
    await select(NavigatedViewer);

    expect(entry().querySelector('.ajs-select').disabled).toBe(true);
    expect(entry().querySelector('[title="Specializations manager"]')).toBeNull();
  });
});
