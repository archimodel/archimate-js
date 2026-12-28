/**
 * A new object gets `id-` and a UUID v4: unique in a whole repository of models (the
 * ArchiModel API), and a valid xs:ID. A loaded object keeps its identifier.
 */
import { describe, it, expect } from 'vitest';

import Modeler from '../../lib/Modeler';
import { getElements, getViews } from '../../lib/util/ModelUtil';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

const UUID = /^id-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('identifiers', () => {

  it('are id- and a UUID v4 for new elements, relationships, nodes and connections', async () => {
    const modeler = new Modeler({ container: createContainer() });
    await modeler.importXML(simpleModel);
    const modeling = modeler.get('modeling'), registry = modeler.get('elementRegistry');
    const root = modeler.get('canvas').getRootElement();
    const actor = registry.get('view-1-actor');

    const shape = modeling.createShape(modeler.get('elementFactory').createShape({ type: actor.type }),
      { x: 700, y: 100 }, root, { attach: true });
    const connection = modeling.connect(actor, shape, { type: 'Association' });

    for (const id of [ shape.id, shape.businessObject.elementRef.identifier, connection.id,
      connection.businessObject.relationshipRef.identifier ]) {
      expect(id).toMatch(UUID);
    }
    expect(new Set([ shape.id, shape.businessObject.elementRef.identifier ]).size).toBe(2);
    // what was loaded keeps its identifier
    expect(getElements(root.modelRef).map(e => e.identifier)).toContain('actor');

    const { xml } = await modeler.saveXML();
    expect(await validate(xml)).toEqual([]);
  });

  it('are id- and a UUID v4 for a new model and its first view', async () => {
    const modeler = new Modeler({ container: createContainer() });
    await modeler.createNewModel();
    const model = modeler.get('canvas').getRootElement().modelRef;

    expect(model.identifier).toMatch(UUID);
    expect(getViews(model)[0].identifier).toMatch(UUID);
  });
});
