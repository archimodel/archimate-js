import { describe, it, expect } from 'vitest';

import Viewer from '../../lib/Viewer';
import NavigatedViewer from '../../lib/NavigatedViewer';
import Modeler from '../../lib/Modeler';

import simpleModel from '../fixtures/simple-model.xml?raw';

import { createContainer, drawnElements } from '../helper';

function drawnIds(diagram) {
  return drawnElements(diagram).map(element => element.id).sort();
}

const MAIN_VIEW_IDS = [
  'view-1-actor', 'view-1-app', 'view-1-assignment', 'view-1-node',
  'view-1-role', 'view-1-serving', 'view-1-system-software'
];

describe.each([
  [ 'Viewer', Viewer ],
  [ 'NavigatedViewer', NavigatedViewer ],
  [ 'Modeler', Modeler ]
])('%s', (name, Diagram) => {

  async function open(xml, view) {
    const diagram = new Diagram({ container: createContainer() });
    const result = await diagram.importXML(xml, view);
    return { diagram, result };
  }

  it('opens the first view of a model', async () => {
    const { diagram, result } = await open(simpleModel);

    expect(result.warnings).toEqual([]);
    expect(diagram.getModel().name).toBe('Test model');
    expect(drawnIds(diagram)).toEqual(MAIN_VIEW_IDS);
  });

  it('draws nested elements and connections', async () => {
    const { diagram } = await open(simpleModel);
    const registry = diagram.get('elementRegistry');

    expect(registry.get('view-1-system-software').host).toBe(registry.get('view-1-node'));

    const serving = registry.get('view-1-serving');
    expect(serving.source).toBe(registry.get('view-1-app'));
    expect(serving.target).toBe(registry.get('view-1-system-software'));
    expect(serving.waypoints).toHaveLength(2);
  });

  it('opens a view given by id', async () => {
    const { diagram } = await open(simpleModel, 'view-2');

    expect(drawnIds(diagram)).toEqual([ 'view-2-app' ]);
  });

  it('switches to another view', async () => {
    const { diagram } = await open(simpleModel);

    await diagram.openView('view-2');
    expect(drawnIds(diagram)).toEqual([ 'view-2-app' ]);

    await diagram.openView('view-1');
    expect(drawnIds(diagram)).toEqual(MAIN_VIEW_IDS);
  });

  it('rejects an unknown view', async () => {
    const { diagram } = await open(simpleModel);

    await expect(diagram.openView('missing')).rejects.toThrow('View <missing> not found');
  });

  it('rejects a document that is not XML', async () => {
    const diagram = new Diagram({ container: createContainer() });

    await expect(diagram.importXML('not xml')).rejects.toThrow();
  });

  it('saves the model it opened unchanged', async () => {
    const { diagram } = await open(simpleModel);

    const { xml } = await diagram.saveXML({ format: true });

    expect(xml.trim()).toBe(simpleModel.trim());
  });

  it('exports the view as SVG', async () => {
    const { diagram } = await open(simpleModel);

    const { svg } = await diagram.saveSVG();

    expect(svg).toMatch(/^<\?xml/);
    expect(svg).toContain('<svg');
    expect(svg).toContain('Business Actor');
  });
});
