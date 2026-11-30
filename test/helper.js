/**
 * Test helpers: each test gets its own container, removed after the test.
 */
import { afterEach } from 'vitest';

const containers = [];

afterEach(() => {
  containers.splice(0).forEach(container => container.remove());
});

export function createContainer() {
  const container = document.createElement('div');
  container.style.width = '1000px';
  container.style.height = '700px';
  document.body.appendChild(container);
  containers.push(container);
  return container;
}

/** The view elements (shapes and connections) drawn on the canvas, without the root and the labels */
export function drawnElements(diagram) {
  const root = diagram.get('canvas').getRootElement();
  return diagram.get('elementRegistry').filter(element => element !== root && element.type !== 'label');
}
