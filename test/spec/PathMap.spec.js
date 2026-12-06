import { describe, it, expect } from 'vitest';

import PathMap from '../../lib/draw/PathMap';

describe('PathMap', function() {

  const pathMap = new PathMap();

  it('scales a path and computes its formulas', function() {

    // FIGURE_NOTE is 100 x 70; drawn at 200 x 140, every value doubles
    const path = pathMap.getScaledPath('FIGURE_NOTE', {
      xScaleFactor: 1,
      yScaleFactor: 1,
      containerWidth: 200,
      containerHeight: 140,
      position: { mx: 0, my: 0 }
    });

    // {{e.y0}-15} = 140 - 15, {{e.x0}-15} = 200 - 15
    expect(path).toBe('m 0,0 h 200 v 125 l -15,15 h -185 v -140 z');
  });

});
