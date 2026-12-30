/**
 * The order of the nodes and connexions in the XML is the drawing order: undo gives back the same file,
 * and redo the same file as the change.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';

import { createContainer } from '../helper';

import simpleModel from '../fixtures/simple-model.xml?raw';

// a second node nested in view-1-node, after view-1-system-software
const twoNested = simpleModel.replace(
  /(<node xsi:type="Element" identifier="view-1-system-software"[\s\S]*?<\/node>)/,
  nested => nested + nested.replace('view-1-system-software', 'view-1-nested-2')
);

async function open(xml) {
  const modeler = new Modeler({ container: createContainer() });
  await modeler.importXML(xml);

  const registry = modeler.get('elementRegistry');

  return {
    modeling: modeler.get('modeling'),
    commandStack: modeler.get('commandStack'),
    view: modeler.get('canvas').getRootElement(),
    get: id => registry.get('view-1-' + id),
    save: async () => (await modeler.saveXML({ format: true })).xml
  };
}

const CHANGES = {
  'a node moved without a target': ({ modeling, get }) =>
    modeling.moveElements([ get('actor') ], { x: 10, y: 0 }),

  'a node moved in the view': ({ modeling, get, view }) =>
    modeling.moveElements([ get('actor') ], { x: 10, y: 0 }, view, { attach: true }),

  'several nodes moved together': ({ modeling, get, view }) =>
    modeling.moveElements([ get('actor'), get('node') ], { x: 10, y: 0 }, view),

  'a container moved with its nested nodes': ({ modeling, get }) =>
    modeling.moveElements([ get('node') ], { x: 10, y: 0 }),

  'a nested node moved in its container': ({ modeling, get }) =>
    modeling.moveElements([ get('system-software') ], { x: 10, y: 0 }, get('node'), { attach: true }),

  'a nested node moved out': ({ modeling, get, view }) =>
    modeling.moveElements([ get('system-software') ], { x: 300, y: 200 }, view, { attach: true }),

  'a node nested in another one': ({ modeling, get }) =>
    modeling.moveElements([ get('actor') ], { x: 180, y: 260 }, get('node'), { attach: true }),

  'a node nested in the one it is connected to': ({ modeling, get }) =>
    modeling.moveElements([ get('role') ], { x: -300, y: 0 }, get('actor'), { attach: true }),

  'a node removed': ({ modeling, get }) =>
    modeling.removeElements([ get('actor') ]),

  'a container removed with its nested nodes': ({ modeling, get }) =>
    modeling.removeElements([ get('node') ]),

  'a connexion removed': ({ modeling, get }) =>
    modeling.removeElements([ get('assignment') ])
};

describe('undo and redo keep the order of the XML', () => {

  it.each(Object.entries(CHANGES))('%s', async (name, change) => {
    const opened = await open(twoNested);
    const { commandStack, save } = opened;

    const before = await save();

    change(opened);
    const after = await save();
    expect(after).not.toBe(before);

    // twice: redo keeps what the next undo needs
    for (let round = 0; round < 2; round++) {
      commandStack.undo();
      expect(await save()).toBe(before);

      commandStack.redo();
      expect(await save()).toBe(after);
    }
  });
});
