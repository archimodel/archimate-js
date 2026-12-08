/**
 * A relationship keeps its identifier when it gets another type (Set Relation),
 * when it is reversed or reconnected: no orphan relationship is left in <relationships>.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { getRelationships } from '../../lib/util/ModelUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

/** The serving relationship is also shown in view-2 */
const twoViewsModel = simpleModel.replace(
  '      </view>\n    </diagrams>',
  `        <node xsi:type="Element" identifier="view-2-system-software" x="400" y="100" w="120" h="55" elementRef="system-software" />
        <connection xsi:type="Relationship" identifier="view-2-serving" source="view-2-app" target="view-2-system-software" relationshipRef="serving" />
      </view>
    </diagrams>`
);

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml || simpleModel);

  const registry = modeler.get('elementRegistry');
  const model = modeler.get('canvas').getRootElement().modelRef;

  return {
    modeler,
    registry,
    modeling: modeler.get('modeling'),
    commandStack: modeler.get('commandStack'),
    relationships: () => getRelationships(model),
    model
  };
}

async function save(modeler) {
  const { xml } = await modeler.saveXML({ format: true });
  expect(await validate(xml)).toEqual([]);

  return xml;
}

describe('Set Relation', () => {

  it('gives the relationship another type, with the same identifier, name and documentation', async () => {
    const { modeler, registry, modeling, relationships } = await open();
    const connection = registry.get('view-1-assignment');
    const old = connection.businessObject.relationshipRef;

    old.name = 'plays';
    const count = relationships().length;

    modeling.replaceRelationshipType(connection, 'Association');

    const relationship = connection.businessObject.relationshipRef;

    expect(connection.type).toBe('Association');
    expect(relationship).not.toBe(old);
    expect(relationship.identifier).toBe('assignment');
    expect(relationship.name).toBe('plays');
    expect(relationship.source.identifier).toBe('actor');
    expect(relationship.target.identifier).toBe('role');
    expect(relationships().length).toBe(count);
    expect(relationships()).not.toContain(old);

    const xml = await save(modeler);
    expect(xml).toContain('xsi:type="Association" identifier="assignment"');
    expect(xml).not.toContain('xsi:type="Assignment"');
  });

  it('is undone and redone', async () => {
    const { registry, modeling, commandStack, relationships } = await open();
    const connection = registry.get('view-1-assignment');
    const old = connection.businessObject.relationshipRef;
    const before = relationships().slice();

    modeling.replaceRelationshipType(connection, 'Association');
    const replaced = connection.businessObject.relationshipRef;

    commandStack.undo();

    expect(connection.type).toBe('Assignment');
    expect(connection.businessObject.relationshipRef).toBe(old);
    expect(relationships()).toEqual(before);

    commandStack.redo();

    expect(connection.type).toBe('Association');
    expect(connection.businessObject.relationshipRef).toBe(replaced);
    expect(relationships().length).toBe(before.length);
  });

  it('reverses the relationship, keeping its identifier', async () => {
    const { modeler, registry, modeling, commandStack, relationships } = await open();
    const connection = registry.get('view-1-assignment');
    const actor = registry.get('view-1-actor');
    const count = relationships().length;

    // Role -> Actor: Association is allowed
    modeling.replaceRelationshipType(connection, 'Association', true);

    const relationship = connection.businessObject.relationshipRef;

    expect(connection.target).toBe(actor);
    expect(connection.businessObject.target).toBe(actor.businessObject);
    expect(relationship.identifier).toBe('assignment');
    expect(relationship.source.identifier).toBe('role');
    expect(relationship.target.identifier).toBe('actor');
    expect(relationships().length).toBe(count);
    await save(modeler);

    commandStack.undo();

    expect(connection.source).toBe(actor);
    expect(connection.businessObject.relationshipRef.source.identifier).toBe('actor');
  });

  it('is done from the Set Relation menu', async () => {
    const { modeler, registry, relationships } = await open();
    const connection = registry.get('view-1-assignment');
    const count = relationships().length;

    modeler.get('connectionMenuProvider').getEntries(connection)
      .find(entry => entry.id === 'association-connect')
      .action();

    expect(connection.type).toBe('Association');
    expect(connection.businessObject.relationshipRef.identifier).toBe('assignment');
    expect(relationships().length).toBe(count);
  });

  it('replaces the relationship in all the views and in the relationships to it', async () => {
    const { modeler, registry, modeling, relationships } = await open(twoViewsModel);
    const connection = registry.get('view-1-serving');
    const old = connection.businessObject.relationshipRef;

    // an association to the serving relationship
    const association = modeling.connect(registry.get('view-1-actor'), connection, { type: 'Association' });

    expect(association.businessObject.relationshipRef.target).toBe(old);

    modeling.replaceRelationshipType(connection, 'Association');

    const relationship = connection.businessObject.relationshipRef;
    const otherView = modeler.get('canvas').getRootElement().modelRef.views.diagrams.view[1];

    expect(association.businessObject.relationshipRef.target).toBe(relationship);
    expect(otherView.connection[0].relationshipRef).toBe(relationship);
    expect(relationships()).not.toContain(old);

    const xml = await save(modeler);
    expect(xml.match(/identifier="serving"/g).length).toBe(1);
  });

  it('gives a new connection its first relationship', async () => {
    const { registry, modeling, commandStack, relationships } = await open();
    const count = relationships().length;
    const connection = modeling.connect(registry.get('view-1-role'), registry.get('view-1-actor'), { type: 'Relationship' });

    expect(relationships().length).toBe(count);

    modeling.replaceRelationshipType(connection, 'Association');

    expect(connection.businessObject.relationshipRef.source.identifier).toBe('role');
    expect(relationships().length).toBe(count + 1);

    commandStack.undo();

    expect(relationships().length).toBe(count);
  });
});

describe('Reconnect', () => {

  it('keeps the relationship and its identifier, with its new end', async () => {
    const { modeler, registry, modeling, commandStack, relationships } = await open();
    const connection = registry.get('view-1-serving');
    const relationship = connection.businessObject.relationshipRef;
    const node = registry.get('view-1-node');
    const count = relationships().length;

    modeling.reconnectEnd(connection, node, { x: node.x + 10, y: node.y + 10 });

    expect(connection.target).toBe(node);
    expect(connection.businessObject.relationshipRef).toBe(relationship);
    expect(relationship.target.identifier).toBe('node');
    expect(relationships().length).toBe(count);

    const xml = await save(modeler);
    expect(xml).toContain('identifier="serving" source="app" target="node"');

    commandStack.undo();

    expect(relationship.target.identifier).toBe('system-software');
    expect(connection.businessObject.relationshipRef).toBe(relationship);
  });
});
