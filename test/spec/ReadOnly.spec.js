import { describe, it, expect } from 'vitest';

import Viewer from '../../lib/Viewer';
import NavigatedViewer from '../../lib/NavigatedViewer';
import Modeler from '../../lib/Modeler';

import simpleModel from '../fixtures/simple-model.xml?raw';

import { createContainer } from '../helper';

// services that change the model or offer editing tools
const EDITING_SERVICES = [
  'modeling', 'commandStack', 'archimateRules', 'palette', 'contextPad',
  'directEditing', 'create', 'move', 'resize', 'connect', 'bendpoints',
  'copyPaste', 'editorActions', 'popupMenu'
];

const NAVIGATION_SERVICES = [ 'moveCanvas', 'zoomScroll', 'keyboardMove' ];

async function open(Diagram) {
  const diagram = new Diagram({ container: createContainer() });
  await diagram.importXML(simpleModel);
  return diagram;
}

function has(diagram, service) {
  return !!diagram.get(service, false);
}

describe.each([
  [ 'Viewer', Viewer ],
  [ 'NavigatedViewer', NavigatedViewer ]
])('%s is read-only', (name, Diagram) => {

  it.each(EDITING_SERVICES)('has no %s', async service => {
    const diagram = await open(Diagram);

    expect(has(diagram, service)).toBe(false);
  });

  it('lets the user select an element', async () => {
    const diagram = await open(Diagram);
    const actor = diagram.get('elementRegistry').get('view-1-actor');

    diagram.get('selection').select(actor);

    expect(diagram.get('selection').get()).toEqual([ actor ]);
  });

  it('keeps the model unchanged', async () => {
    const diagram = await open(Diagram);

    const { xml } = await diagram.saveXML({ format: true });

    expect(xml.trim()).toBe(simpleModel.trim());
  });
});

describe('navigation', () => {

  it.each(NAVIGATION_SERVICES)('Viewer has no %s', async service => {
    expect(has(await open(Viewer), service)).toBe(false);
  });

  it.each(NAVIGATION_SERVICES)('NavigatedViewer has %s', async service => {
    expect(has(await open(NavigatedViewer), service)).toBe(true);
  });

  it.each(NAVIGATION_SERVICES)('Modeler has %s', async service => {
    expect(has(await open(Modeler), service)).toBe(true);
  });
});

describe('Modeler', () => {

  it.each(EDITING_SERVICES)('has %s', async service => {
    expect(has(await open(Modeler), service)).toBe(true);
  });
});
