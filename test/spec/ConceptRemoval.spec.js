/**
 * The elements and relationships no view shows any more, after the user removes nodes or
 * connexions, or changes the element of a node (Set Element Reference): removed or kept,
 * as the model says (am:unusedConcepts), or as the user answers.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { getElements, getRelationships } from '../../lib/util/ModelUtil';
import { isRelationshipShown } from '../../lib/util/UsageUtil';
import { UNUSED_CONCEPTS_EVENT } from '../../lib/features/modeling/UnusedConcepts';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

// a second Business Actor, shown nowhere
const withOtherActor = simpleModel.replace('    <element xsi:type="BusinessRole"',
  '    <element xsi:type="BusinessActor" identifier="actor-2"><name>Other Actor</name></element>\n    <element xsi:type="BusinessRole"');

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml || simpleModel);

  const model = modeler.get('canvas').getRootElement().modelRef;
  const eventBus = modeler.get('eventBus');

  // the questions, answered by `answer` (remove, remember)
  const questions = [];
  let answer = null;

  eventBus.on(UNUSED_CONCEPTS_EVENT, function(event) {
    questions.push({
      elements: event.elements.map(element => element.identifier),
      relationships: event.relationships.map(relationship => relationship.identifier)
    });

    if (answer) {
      event.answer(answer[0], answer[1]);
      return true;
    }
  });

  return {
    modeler,
    model,
    questions,
    answerWith: (remove, remember) => { answer = [ remove, remember ]; },
    registry: modeler.get('elementRegistry'),
    modeling: modeler.get('modeling'),
    unusedConcepts: modeler.get('unusedConcepts'),
    commandStack: modeler.get('commandStack'),
    elementIds: () => getElements(model).map(element => element.identifier),
    relationshipIds: () => getRelationships(model).map(relationship => relationship.identifier)
  };
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);

  return xml;
}

describe('unused elements and relationships', () => {

  it('without an answer, they are kept; modeling.removeElements keeps them too', async () => {
    const { registry, modeling, unusedConcepts, elementIds, relationshipIds, questions } = await open();

    unusedConcepts.removeElements([ registry.get('view-1-assignment') ]);
    expect(questions).toEqual([ { elements: [], relationships: [ 'assignment' ] } ]);
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);

    modeling.removeElements([ registry.get('view-1-actor') ]);
    expect(elementIds()).toContain('actor');
  });

  it('the question lists the elements and their relationships; Remove removes them, one undo puts them back', async () => {
    const { modeler, registry, unusedConcepts, commandStack, elementIds, relationshipIds, questions, answerWith } = await open();

    answerWith(true, false);
    unusedConcepts.removeElements([ registry.get('view-1-actor') ]);

    expect(questions).toEqual([ { elements: [ 'actor' ], relationships: [ 'assignment' ] } ]);
    expect(elementIds()).not.toContain('actor');
    expect(relationshipIds()).toEqual([ 'serving' ]);
    await save(modeler);

    commandStack.undo();
    expect(elementIds()).toEqual([ 'actor', 'role', 'node', 'system-software', 'app' ]);
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);
    expect(registry.get('view-1-actor')).toBeDefined();
  });

  it('an element shown by another view is not asked about; its relationship shown nowhere else is', async () => {
    const { registry, unusedConcepts, elementIds, relationshipIds, questions, answerWith } = await open();

    answerWith(true, false);

    // Application Component is also in view-2
    unusedConcepts.removeElements([ registry.get('view-1-app') ]);

    expect(questions).toEqual([ { elements: [], relationships: [ 'serving' ] } ]);
    expect(elementIds()).toContain('app');
    expect(relationshipIds()).toEqual([ 'assignment' ]);
  });

  it('nothing left unused: no question', async () => {
    const { modeler, registry, modeling, unusedConcepts, questions } = await open();

    // a second node of the Business Actor
    const actor = registry.get('view-1-actor');
    const shape = modeler.get('elementFactory').createShape({ type: actor.type });
    const second = modeling.createShape(shape, { x: 700, y: 100 }, actor.parent, { attach: true });
    modeling.replaceElementRef(second, actor.businessObject.elementRef);

    unusedConcepts.removeElements([ second ]);
    expect(questions).toEqual([]);
  });

  it('a node with a nested node: both elements are asked about', async () => {
    const { registry, unusedConcepts, questions } = await open();

    unusedConcepts.removeElements([ registry.get('view-1-node') ]);

    expect(questions[0].elements.sort()).toEqual([ 'node', 'system-software' ]);
    expect(questions[0].relationships).toEqual([ 'serving' ]);
  });

  it('Remember saves the choice in the model: not asked again, saved as am:unusedConcepts, undone with the removal', async () => {
    const { modeler, model, registry, unusedConcepts, commandStack, relationshipIds, questions, answerWith } = await open();

    answerWith(true, true);
    unusedConcepts.removeElements([ registry.get('view-1-assignment') ]);
    expect(model.unusedConcepts).toBe('remove');

    const xml = await save(modeler);
    expect(xml).toContain('am:unusedConcepts="remove"');

    answerWith(false, false);
    unusedConcepts.removeElements([ registry.get('view-1-serving') ]);
    expect(questions.length).toBe(1);
    expect(relationshipIds()).toEqual([]);

    commandStack.undo();
    commandStack.undo();
    expect(model.unusedConcepts).toBeUndefined();
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);
  });

  it('Keep and Remember: kept, not asked again; the model property changes it back to ask', async () => {
    const { model, registry, modeling, unusedConcepts, relationshipIds, questions, answerWith } = await open();

    answerWith(false, true);
    unusedConcepts.removeElements([ registry.get('view-1-assignment') ]);
    expect(model.unusedConcepts).toBe('keep');
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);

    unusedConcepts.removeElements([ registry.get('view-1-serving') ]);
    expect(questions.length).toBe(1);

    modeling.setUnusedConceptsPolicy(undefined);
    expect(model.unusedConcepts).toBeUndefined();

    unusedConcepts.removeElements([ registry.get('view-1-actor') ]);
    expect(questions.length).toBe(2);
  });

  it('a relationship shown by nesting is shown', async () => {
    const { model } = await open();

    const node = getElements(model).find(element => element.identifier === 'node');
    const software = getElements(model).find(element => element.identifier === 'system-software');

    expect(isRelationshipShown(model, { source: node, target: software })).toBe(true);
    expect(isRelationshipShown(model, { source: software, target: node })).toBe(true);
  });

  it('nesting a node keeps the relationship of the connexion it removes', async () => {
    const { registry, modeling, relationshipIds } = await open();

    const actor = registry.get('view-1-actor'),
          role = registry.get('view-1-role');

    modeling.resizeShape(role, { x: 340, y: 72, width: 300, height: 200 });
    modeling.moveElements([ actor ], { x: 340, y: 60 }, role, { attach: true });

    expect(actor.host).toBe(role);
    expect(registry.get('view-1-assignment')).toBeUndefined();
    expect(relationshipIds()).toContain('assignment');
  });

  it('the <organizations> items of a removed element go with it', async () => {
    const xml = simpleModel.replace('  <views>', `  <organizations>
    <item identifier="folder-1">
      <label>Business</label>
      <item identifierRef="actor" />
      <item identifierRef="role" />
      <item identifierRef="assignment" />
    </item>
  </organizations>
  <views>`);

    const { modeler, model, registry, unusedConcepts, commandStack, answerWith } = await open(xml);

    const refs = () => model.organizations[0].item[0].item.map(item => item.identifierRef.identifier);

    answerWith(true, false);
    unusedConcepts.removeElements([ registry.get('view-1-actor') ]);
    expect(refs()).toEqual([ 'role' ]);

    const saved = await save(modeler);
    expect(saved).not.toContain('identifierRef="actor"');

    commandStack.undo();
    expect(refs()).toEqual([ 'actor', 'role', 'assignment' ]);
  });
});

describe('Set Element Reference', () => {

  function otherActor(model) {
    return getElements(model).find(element => element.identifier === 'actor-2');
  }

  it('the connexions follow the new element; Remove removes the old element and relationship', async () => {
    const { modeler, model, registry, unusedConcepts, commandStack, elementIds, relationshipIds, questions, answerWith } = await open(withOtherActor);

    const actor = registry.get('view-1-actor'),
          connection = registry.get('view-1-assignment');

    answerWith(true, false);
    unusedConcepts.setElementRef(actor, otherActor(model));

    expect(questions).toEqual([ { elements: [ 'actor' ], relationships: [ 'assignment' ] } ]);

    const relationship = connection.businessObject.relationshipRef;
    expect(actor.businessObject.elementRef.identifier).toBe('actor-2');
    expect(relationship.type).toBe('Assignment');
    expect(relationship.source.identifier).toBe('actor-2');
    expect(relationship.target.identifier).toBe('role');
    expect(elementIds()).not.toContain('actor');
    expect(relationshipIds()).not.toContain('assignment');
    await save(modeler);

    commandStack.undo();
    expect(actor.businessObject.elementRef.identifier).toBe('actor');
    expect(connection.businessObject.relationshipRef.identifier).toBe('assignment');
    expect(elementIds()).toContain('actor');
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);
  });

  it('an existing relationship between the new ends is reused; Keep keeps the old ones', async () => {
    const xml = withOtherActor.replace('  </relationships>',
      '    <relationship xsi:type="Assignment" identifier="assignment-2" source="actor-2" target="role" />\n  </relationships>');

    const { modeler, model, registry, unusedConcepts, elementIds, relationshipIds, answerWith } = await open(xml);

    answerWith(false, false);
    unusedConcepts.setElementRef(registry.get('view-1-actor'), otherActor(model));

    expect(registry.get('view-1-assignment').businessObject.relationshipRef.identifier).toBe('assignment-2');
    expect(elementIds()).toContain('actor');
    expect(relationshipIds()).toEqual([ 'assignment', 'serving', 'assignment-2' ]);
    await save(modeler);
  });
});
