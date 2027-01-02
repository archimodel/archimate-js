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
  getDraftReplacedValues,
  getLockedProperties,
  getReplacedValues,
  getSpecializationCopy,
  getSpecializationProperties,
  getSpecializations,
  getSpecializationTree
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

  it('stay on a connexion whose label is hidden, each with its own eye', async () => {
    const { specializations, modeling, connection, relationship, text, commandStack, save } = await open();
    const label = () => getNameLabel(connection),
          material = specializations.add(relationship.type, 'Material');

    modeling.updateName(connection, 'parts');
    specializations.assign(relationship, material);

    const before = await save(),
          { height } = label();

    modeling.setLabelVisible(connection, false);
    expect(text(label())).toEqual([ '«Material»' ]);
    expect(label().hidden).toBe(false);
    expect(label().height).toBeLessThan(height);

    // read again
    const again = await open(await save());
    expect(again.text(getNameLabel(again.connection))).toEqual([ '«Material»' ]);
    expect(getNameLabel(again.connection).hidden).toBe(false);

    specializations.setVisible(connection, false);
    expect(label().hidden).toBe(true);

    modeling.setLabelVisible(connection, true);
    expect(text(label())).toEqual([ 'parts' ]);
    expect(label().hidden).toBe(false);

    commandStack.undo();
    expect(label().hidden).toBe(true);
    commandStack.undo();
    expect(label().hidden).toBe(false);
    expect(text(label())).toEqual([ '«Material»' ]);
    commandStack.undo();
    expect(text(label())).toEqual([ '«Material»', 'parts' ]);
    expect(await save()).toBe(before);

    // without its specialization, nothing is left to show
    modeling.setLabelVisible(connection, false);
    specializations.assign(relationship, null);
    expect(label().hidden).toBe(true);
    commandStack.undo();
    expect(label().hidden).toBe(false);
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

describe('specializations of a specialization', () => {

  async function openFamily() {
    const diagram = await open(),
          { specializations, modeling, concept } = diagram;

    [ 'Hosting', 'Level', 'Owner' ].forEach((name) => modeling.createProperty({ name, type: 'string' }));

    const service = specializations.add(concept.type, 'Microservice', { properties: [
            { name: 'Hosting', values: [ 'Cloud' ], locked: true },
            { name: 'Level', values: [ 'Low' ], locked: false }
          ] }),
          java = specializations.add(concept.type, 'Java', { parent: service }),
          spring = specializations.add(concept.type, 'Spring', { parent: java });

    return {
      ...diagram, service, java, spring,
      values: () => getConceptProperties(concept).map(({ name, value }) => name + '=' + value),
      given: (specialization) => getSpecializationProperties(specialization).map(
        ({ name, values, locked, source }) => `${ name }=${ values }${ locked ? '!' : '' } ${ source.name }`
      )
    };
  }

  it('have the properties of their parents, and the changes that go down', async () => {
    const { specializations, model, concept, service, java, spring, values, given, commandStack } = await openFamily();

    specializations.assign(concept, spring);
    expect(values()).toEqual([ 'Hosting=Cloud', 'Level=Low' ]);
    expect(getLockedProperties(concept).get('Hosting').specialization).toBe(service);

    // a locked value of the parent goes down, and stays when the child has another one
    const edge = [ { name: 'Hosting', values: [ 'Edge' ], locked: true }, { name: 'Level', values: [ 'Low' ], locked: false } ];

    expect(getDraftReplacedValues(model, { specialization: service, properties: edge }))
      .toMatchObject([ { concept, name: 'Hosting', oldValues: [ 'Cloud' ], values: [ 'Edge' ] } ]);
    specializations.setProperties(service, edge);
    expect(values()).toEqual([ 'Hosting=Edge', 'Level=Low' ]);
    specializations.setProperties(java, [ { name: 'Hosting', values: [ 'Local' ], locked: false } ]);
    expect(values()).toEqual([ 'Hosting=Edge', 'Level=Low' ]);

    // an unlocked one is changed and locked below, and a new one is added
    specializations.setProperties(java, [
      { name: 'Level', values: [ 'High' ], locked: true }, { name: 'Owner', values: [ 'Ann' ], locked: false }
    ]);
    expect(given(spring)).toEqual([ 'Hosting=Edge! Microservice', 'Level=High! Java', 'Owner=Ann Java' ]);
    expect(values()).toEqual([ 'Hosting=Edge', 'Level=High', 'Owner=Ann' ]);

    commandStack.undo();
    expect(values()).toEqual([ 'Hosting=Edge', 'Level=Low' ]);
  });

  it('have a parent of their type, never below them', async () => {
    const { specializations, model, concept, relationship, service, java, spring, given, values, save, commandStack } = await openFamily();
    const flow = specializations.add(relationship.type, 'Material');

    expect(() => specializations.setParent(java, flow)).toThrow();
    expect(() => specializations.setParent(service, service)).toThrow();
    expect(() => specializations.setParent(service, spring)).toThrow();
    expect(() => specializations.add(relationship.type, 'Other', { parent: service })).toThrow();

    expect(getSpecializationTree(model).map(({ specialization, depth }) => depth + specialization.name))
      .toEqual([ '0Material', '0Microservice', '1Java', '2Spring' ]);

    // read again
    const xml = await save(),
          again = await open(xml);

    expect(getSpecializationTree(again.model)).toMatchObject([ {}, { depth: 0 }, { depth: 1 }, { depth: 2 } ]);
    expect(await again.save()).toBe(xml);

    specializations.assign(concept, java);
    specializations.setParent(java, null);
    expect(given(java)).toEqual([]);
    expect(values()).toEqual([ 'Hosting=Cloud', 'Level=Low' ]);
    expect(getLockedProperties(concept).size).toBe(0);
    commandStack.undo();
    expect(given(java)).toHaveLength(2);
  });

  it('are read from a file where they make a loop', async () => {
    const { java, spring, service, save } = await openFamily(),
          xml = (await save()).replace(`name="${ service.name }"`, `name="${ service.name }" parentRef="${ spring.id }"`),
          { model } = await open(xml);

    expect(getSpecializationTree(model)).toHaveLength(3);
    expect(getSpecializations(model).every((specialization) => getSpecializationProperties(specialization).length === 2)).toBe(true);
    expect(java.parentRef).toBe(service);
  });

  it('show the image of the nearest parent', async () => {
    const { specializations, modeling, actor, concept, service, java, spring, text, commandStack } = await openFamily();
    const red = modeling.addImage({ name: 'a', content: WIDE }),
          blue = modeling.addImage({ name: 'b', content: WIDE.replace('red', 'blue') });

    modeling.setFigure(actor, 'icon');
    specializations.assign(concept, spring);

    // drawn again, with its proportions
    specializations.setImage(service, red);
    expect(getNodeImage(actor)).toBe(red);
    expect(actor.width / actor.height).toBeCloseTo(2, 1);
    expect(text(actor)[0]).toBe('«Spring»');

    specializations.setImage(java, blue);
    expect(getNodeImage(actor)).toBe(blue);
    specializations.setImage(java, null);
    expect(getNodeImage(actor)).toBe(red);

    specializations.setParent(spring, null);
    expect(getNodeImage(actor)).toBeUndefined();
    commandStack.undo();
    expect(getNodeImage(actor)).toBe(red);
  });

  it('go up when their parent is removed, with what it gave', async () => {
    const { specializations, modeling, concept, service, java, spring, given, values, save, commandStack } = await openFamily();
    const image = modeling.addImage({ name: 'a', content: WIDE });

    specializations.setProperties(java, [ { name: 'Owner', values: [ 'Ann' ], locked: true } ]);
    specializations.setImage(java, image);
    specializations.assign(concept, spring);

    const before = await save(),
          oldValues = values();

    specializations.remove(java);
    expect(spring.parentRef).toBe(service);
    expect(spring.imageRef).toBe(image);
    expect(given(spring)).toEqual([ 'Hosting=Cloud! Microservice', 'Level=Low Microservice', 'Owner=Ann! Spring' ]);

    specializations.remove(service);
    expect(spring.parentRef).toBeUndefined();
    expect(given(spring).sort()).toEqual([ 'Hosting=Cloud! Spring', 'Level=Low Spring', 'Owner=Ann! Spring' ]);
    expect(values()).toEqual(oldValues);
    expect(await save()).not.toContain('parentRef');

    commandStack.undo();
    commandStack.undo();
    expect(await save()).toBe(before);
  });

  it('copy an element, without a link to it', async () => {
    const { specializations, modeling, model, actor, concept, service, given } = await openFamily();
    const image = modeling.addImage({ name: 'a', content: WIDE });

    modeling.setFigure(actor, 'icon', image);
    modeling.updateConceptProperties(concept, [
      { name: 'Hosting', value: 'Local' }, { name: 'Level', value: 'Low' }, { name: 'Owner', value: 'Ann' }, { name: 'Owner', value: 'Bob' }
    ]);

    const copy = specializations.add(concept.type, 'Copy', getSpecializationCopy(model, concept)),
          child = specializations.add(concept.type, 'Child', { parent: service, ...getSpecializationCopy(model, concept, service) });

    expect(copy.imageRef).toBe(image);
    expect(given(copy)).toEqual([ 'Hosting=Local Copy', 'Level=Low Copy', 'Owner=Ann,Bob Copy' ]);

    // not what the parent gives
    expect(given(child)).toEqual([ 'Hosting=Cloud! Microservice', 'Level=Low Microservice', 'Owner=Ann,Bob Child' ]);

    modeling.updateConceptProperties(concept, []);
    modeling.setFigure(actor, 'icon', null);
    expect(copy.imageRef).toBe(image);
    expect(given(copy)).toHaveLength(3);
    expect(getConceptSpecializations(concept)).toEqual([]);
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
          eye = () => entry().querySelector('.ajs-eye');

    expect(eye().disabled).toBe(true);

    await userEvent.click(entry().querySelector('.ajs-select'));
    await expect.poll(() => withText(document, 'Person')).toBeTruthy();
    await userEvent.click(withText(document, 'Person'));
    await expect.poll(() => getConceptSpecializations(concept)).toEqual([ person ]);
    await expect.poll(() => eye().disabled).toBe(false);

    expect(eye().title).toBe('Hide the specialization on the view');
    await userEvent.click(eye());
    await expect.poll(() => eye().title).toBe('Show the specialization on the view');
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

  it('are created with a parent, or from an element', async () => {
    const { diagram, concept, specializations, modeling } = await select();

    modeling.createProperty({ name: 'Hosting', type: 'string' });
    modeling.updateConceptProperties(concept, [ { name: 'Hosting', value: 'Local' } ]);

    const parent = specializations.add(concept.type, 'Person', { properties: [ { name: 'Hosting', values: [ 'Cloud' ], locked: true } ] }),
          list = (label) => manager().querySelector(`[aria-label="${ label }"]`);

    const create = async (name, label, option) => {
      await userEvent.click(withText(manager(), 'New specialization'));
      await expect.poll(() => list('Copy the properties and the image of')).toBeTruthy();
      await userEvent.click(list(label));

      const choice = () => [ ...document.querySelectorAll('[role="option"]') ].find((node) => node.textContent === option);

      await expect.poll(choice).toBeTruthy();
      await userEvent.click(choice());
      await userEvent.fill(manager().querySelector('input[aria-label="Name"]'), name);
      await userEvent.click(withText(manager(), 'Create'));
      await expect.poll(() => getSpecializations(diagram.getModel()).find((other) => other.name === name)).toBeTruthy();

      return getSpecializations(diagram.getModel()).find((other) => other.name === name);
    };

    await userEvent.click(entry().querySelector('[title="Specializations manager"]'));
    await expect.poll(manager).toBeTruthy();

    const child = await create('Child', 'Parent', 'Person'),
          lock = () => manager().querySelector('.ajs-inherited .ajs-specialization-lock');

    expect(child.parentRef).toBe(parent);
    await expect.poll(lock).toBeTruthy();
    expect(lock().disabled).toBe(true);
    expect(lock().title).toContain('«Person»');

    const copy = await create('Copy', 'Copy the properties and the image of', concept.name);

    expect(getSpecializationProperties(copy)).toMatchObject([ { name: 'Hosting', values: [ 'Local' ], locked: false } ]);
  });

  it('are filtered by name or type, and folded below their parent', async () => {
    const { concept, specializations } = await select(),
          person = specializations.add(concept.type, 'Person'),
          child = specializations.add(concept.type, 'Child', { parent: person });

    specializations.add(concept.type, 'Team');
    specializations.add('Node', 'Server');

    const names = () => [ ...manager().querySelectorAll('.ajs-specializations-select') ].map((row) => row.textContent),
          arrows = () => [ ...manager().querySelectorAll('button.ajs-specializations-arrow') ],
          field = () => manager().querySelector('[type="search"]');

    await userEvent.click(entry().querySelector('[title="Specializations manager"]'));
    await expect.poll(() => manager() && names()).toEqual([ 'Person', 'Child', 'Server', 'Team' ]);
    expect(arrows()).toHaveLength(1);

    await userEvent.click(arrows()[0]);
    await expect.poll(names).toEqual([ 'Person', 'Server', 'Team' ]);
    expect(arrows()[0].getAttribute('aria-expanded')).toBe('false');

    // the parent of a match stays, and is open
    await userEvent.fill(field(), 'chi');
    await expect.poll(names).toEqual([ 'Person', 'Child' ]);
    await userEvent.fill(field(), 'nOde');
    await expect.poll(names).toEqual([ 'Server' ]);
    await userEvent.fill(field(), 'zzz');
    await expect.poll(names).toEqual([]);
    expect(manager().textContent).toContain('No specialization matches the filter.');

    // the filter first, not the window
    await userEvent.click(field());
    await userEvent.keyboard('{Escape}');
    await expect.poll(names).toEqual([ 'Person', 'Server', 'Team' ]);
    await userEvent.click(arrows()[0]);
    await expect.poll(names).toContain(child.name);
  });

  it('get a property created from the manager, and not the other ones', async () => {
    const { concept, specializations } = await select(),
          [ first, other ] = [ 'First', 'Other' ].map((name) => specializations.add(concept.type, name)),
          row = (name) => withText(manager(), name),
          properties = (specialization) => getSpecializationProperties(specialization).map(({ name }) => name);

    await userEvent.click(entry().querySelector('[title="Specializations manager"]'));
    await expect.poll(() => manager() && row('First')).toBeTruthy();
    await userEvent.click(withText(manager(), 'Add a property'));
    await userEvent.keyboard('Hosting{Enter}');
    await expect.poll(() => document.querySelector('.ajs-properties-manager [title="Create"]')).toBeTruthy();
    await userEvent.click(document.querySelector('.ajs-properties-manager [title="Create"]'));
    await expect.poll(() => properties(first)).toEqual([ 'Hosting' ]);

    await userEvent.click(row('Other'));
    await expect.poll(() => manager().querySelector('input[aria-label="Name"]').value).toBe('Other');
    await userEvent.click(row('First'));
    await expect.poll(() => manager().querySelector('input[aria-label="Name"]').value).toBe('First');
    expect(properties(other)).toEqual([]);
  });

  it('take the place of the type in the title of Details', async () => {
    const { diagram, actor, concept, specializations } = await select(),
          line = () => document.querySelector('.ajs-object-title .ajs-object-type'),
          type = line().textContent,
          person = specializations.add(concept.type, 'Person');

    specializations.assign(concept, person);
    await expect.poll(() => line().textContent).toBe('Person');
    expect(document.querySelector('.ajs-object-title').querySelector('[title]')).toBeNull();

    // with or without the name on the view
    specializations.setVisible(actor, false);
    specializations.rename(person, 'Human');
    await expect.poll(() => line().textContent).toBe('Human');

    specializations.assign(concept, null);
    await expect.poll(() => line().textContent).toBe(type);
    diagram.get('commandStack').undo();
    await expect.poll(() => line().textContent).toBe('Human');
  });

  it('are read-only in a Viewer', async () => {
    await select(NavigatedViewer);

    expect(entry().querySelector('.ajs-select').disabled).toBe(true);
    expect(entry().querySelector('[title="Specializations manager"]')).toBeNull();
  });
});
