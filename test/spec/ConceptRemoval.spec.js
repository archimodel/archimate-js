/**
 * An element or a relationship lives as long as a view shows it: removing its last node
 * or its last connexion removes it from the model, with its relationships.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { getElements, getRelationships } from '../../lib/util/ModelUtil';
import { isRelationshipShown } from '../../lib/features/modeling/behavior/ConceptRemovalBehavior';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml || simpleModel);

  const model = modeler.get('canvas').getRootElement().modelRef;

  return {
    modeler,
    model,
    registry: modeler.get('elementRegistry'),
    modeling: modeler.get('modeling'),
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

describe('concept removal', () => {

  it('removing the last connexion removes its relationship; undo puts it back at its place', async () => {
    const { modeler, registry, modeling, commandStack, relationshipIds } = await open();

    modeling.removeElements([ registry.get('view-1-assignment') ]);
    expect(relationshipIds()).toEqual([ 'serving' ]);

    const xml = await save(modeler);
    expect(xml).not.toContain('identifier="assignment"');

    commandStack.undo();
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);
  });

  it('removing the last node removes its element and its relationships', async () => {
    const { modeler, registry, modeling, commandStack, elementIds, relationshipIds } = await open();

    modeling.removeElements([ registry.get('view-1-actor') ]);

    expect(elementIds()).not.toContain('actor');
    expect(relationshipIds()).toEqual([ 'serving' ]);
    await save(modeler);

    commandStack.undo();
    expect(elementIds()).toEqual([ 'actor', 'role', 'node', 'system-software', 'app' ]);
    expect(relationshipIds()).toEqual([ 'assignment', 'serving' ]);
  });

  it('an element shown by another view stays; its connexion, shown nowhere else, goes', async () => {
    const { modeler, registry, modeling, elementIds, relationshipIds } = await open();

    // Application Component is also in view-2
    modeling.removeElements([ registry.get('view-1-app') ]);

    expect(elementIds()).toContain('app');
    expect(relationshipIds()).toEqual([ 'assignment' ]);
    await save(modeler);
  });

  it('a nested node removes its parent node, both elements go', async () => {
    const { registry, modeling, elementIds } = await open();

    modeling.removeElements([ registry.get('view-1-node') ]);

    expect(elementIds()).not.toContain('node');
    expect(elementIds()).not.toContain('system-software');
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

    // the role is made large enough to hold the actor, then the actor is moved into it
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

    const { modeler, model, registry, modeling, commandStack } = await open(xml);

    const refs = () => model.organizations[0].item[0].item.map(item => item.identifierRef.identifier);

    modeling.removeElements([ registry.get('view-1-actor') ]);
    expect(refs()).toEqual([ 'role' ]);

    const saved = await save(modeler);
    expect(saved).not.toContain('identifierRef="actor"');

    commandStack.undo();
    expect(refs()).toEqual([ 'actor', 'role', 'assignment' ]);
  });
});
