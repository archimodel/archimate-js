import { describe, expect, it } from 'vitest';

import { exportMetamodel } from '../../lib/metamodel/Export';
import { isRelationshipAllowed } from '../../lib/util/RelationshipUtil';
import written from '../../resources/metamodel.json';

describe('the metamodel as JSON', function() {

  it('is the file in resources (run npm run metamodel after changing lib/metamodel)', function() {
    expect(written).to.eql(exportMetamodel());
  });

  it('lists the 60 element types of ArchiMate 3.2 with their layer', function() {
    expect(Object.keys(written.elements)).to.have.length(60);
    expect(written.elements.BusinessActor).to.eql({ layer: 'Business' });
    expect(written.relationships).to.include.members([ 'Assignment', 'AndJunction', 'OrJunction' ]);
  });

  it('allows what the modeler allows, from an element or a relationship', function() {
    for (const [ source, targets ] of Object.entries(written.allowed)) {
      for (const [ target, types ] of Object.entries(targets)) {
        for (const type of types) {
          expect(isRelationshipAllowed(source, target, type), `${source} ${type} ${target}`).to.be.true;
        }
      }
    }
    expect(written.allowed.BusinessActor.BusinessRole).to.include('Assignment');
    expect(written.allowed.BusinessObject.BusinessActor || []).not.to.include('Assignment');
  });
});
