import { afterEach, describe, it, expect } from 'vitest';
import { userEvent } from 'vitest/browser';

import Modeler from '../../lib/Modeler';
import ModelPanelModule from '../../lib/features/model-panel';
import { getFigureTextBox, getNodeImage } from '../../lib/util/FigureUtil';
import { canMoveToFolder, cleanSVG, getFolderPath, getImageFolders, getImageRatio, getImages, readImageFile } from '../../lib/util/ImageUtil';

import '../../assets/properties-panel.css';

import { createContainer } from '../helper';
import { validate } from '../xsd';

import simpleModel from '../fixtures/simple-model.xml?raw';

const WIDE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20" fill="red"/></svg>',
      SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle cx="5" cy="5" r="5"/></svg>';

async function open(xml = simpleModel) {
  const details = createContainer(),
        diagram = new Modeler({
          container: createContainer(),
          additionalModules: [ ModelPanelModule ],
          debounceInput: false,
          propertiesPanel: { parent: details }
        });

  await diagram.importXML(xml);

  return {
    diagram,
    details,
    get: (name) => diagram.get(name),
    modeling: diagram.get('modeling'),
    model: diagram.getModel(),
    element: (id) => diagram.get('elementRegistry').get(id),
    gfx: (id) => diagram.get('elementRegistry').getGraphics(id),
    async save() {
      const { xml } = await diagram.saveXML({ format: true });
      expect(await validate(xml)).toEqual([]);
      return xml;
    }
  };
}

function rendered() {
  return new Promise(resolve => setTimeout(resolve, 60));
}

function svgFile(content, name = 'logo.svg') {
  return new File([ content ], name, { type: 'image/svg+xml' });
}

function drawBlob(width, height, type) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgb(0, 128, 0)';
  context.fillRect(0, 0, width, height);
  return new Promise(resolve => canvas.toBlob(resolve, type));
}

describe('image files', () => {

  it('removes the scripts and the links of an SVG file, not its drawing', () => {
    const content = cleanSVG(`<?xml version="1.0"?>
      <?xml-stylesheet href="https://evil.example/a.css"?>
      <!DOCTYPE svg [ <!ENTITY red "#f00"> ]>
      <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
           xmlns:ink="http://ink.example/" width="20mm" height="10mm" onload="evil()" ink:version="1">
        <!-- a comment -->
        <script>evil()</script>
        <ink:view/>
        <style>@import url(https://evil.example/b.css);</style>
        <style>.ok { fill: url(#paint) }</style>
        <defs><linearGradient id="paint"><stop stop-color="&red;"/></linearGradient></defs>
        <foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><iframe src="https://evil.example"/></body></foreignObject>
        <a href="javascript:evil()"><path id="p" class="ok" d="M 0 0 h 5" onclick="evil()"/></a>
        <rect width="1" height="1" fill="url(https://evil.example/c.svg#x)" style="stroke: url('//evil.example/d')"/>
        <image width="1" height="1" href="https://evil.example/e.png"/>
        <image width="2" height="2" xlink:href="data:image/png;base64,AAAA"/>
        <use xlink:href="#p"/>
        <set attributeName="href" to="javascript:evil()"/>
      </svg>`);

    expect(content).not.toMatch(/evil|script|foreignObject|comment|[^l]ink:|DOCTYPE|<\?|<set/);

    const root = new DOMParser().parseFromString(content, 'image/svg+xml').documentElement;

    expect(root.localName).toBe('svg');
    expect(root.querySelector('path').getAttribute('d')).toBe('M 0 0 h 5');
    expect(root.querySelector('stop').getAttribute('stop-color')).toBe('#f00');
    expect(root.querySelector('style').textContent).toContain('url(#paint)');
    expect(root.querySelector('use').getAttribute('xlink:href')).toBe('#p');
    expect(root.querySelectorAll('image')[1].getAttribute('xlink:href')).toBe('data:image/png;base64,AAAA');

    // 20 mm x 10 mm
    expect(root.getAttribute('viewBox')).toBe('0 0 75.59 37.8');
  });

  it('gives the same content when it is cleaned twice', () => {
    expect(cleanSVG(cleanSVG(WIDE))).toBe(cleanSVG(WIDE));
  });

  it.each([ [ 'image/png', 'png' ], [ 'image/jpeg', 'jpg' ] ])('reduces a %s image and puts it in an SVG', async (type, extension) => {
    const file = new File([ await drawBlob(1000, 500, type) ], 'My.logo.' + extension, { type }),
          { name, content } = await readImageFile(file);

    expect(name).toBe('My.logo');
    expect(content).toContain('viewBox="0 0 256 128"');
    expect(content).toContain(`href="data:${ type };base64,`);
    expect(cleanSVG(content)).toContain(`data:${ type };base64,`);

    // it is really drawn
    const image = new Image();
    image.src = new DOMParser().parseFromString(content, 'image/svg+xml').querySelector('image').getAttribute('href');
    await image.decode();
    expect([ image.naturalWidth, image.naturalHeight ]).toEqual([ 256, 128 ]);
  });

  it('does not enlarge a small image', async () => {
    const { content } = await readImageFile(new File([ await drawBlob(32, 16, 'image/png') ], 'a.png', { type: 'image/png' }));
    expect(content).toContain('viewBox="0 0 32 16"');
  });

  it('refuses the other files', async () => {
    const code = (file) => readImageFile(file).then(() => null, error => error.code);

    expect(await code(new File([ 'a' ], 'a.txt', { type: 'text/plain' }))).toBe('type');
    expect(await code(new File([ 'a' ], 'a.png', { type: 'image/png' }))).toBe('content');
    expect(await code(svgFile('<svg'))).toBe('content');
    expect(await code(svgFile('<html xmlns="http://www.w3.org/1999/xhtml"/>'))).toBe('content');
    expect(await code(svgFile('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('content');
    expect(await code(svgFile(WIDE.replace('red', 'x'.repeat(300001))))).toBe('size');
  });
});

describe('images of the model', () => {

  it('saves an image once, and reads it again', async () => {
    const { modeling, model, element, save } = await open();
    const name = 'A <b> & "c"',
          content = cleanSVG(WIDE);

    const image = modeling.addImage({ name, content });
    expect(modeling.addImage({ name: 'other', content })).toBe(image);
    expect(getImages(model)).toEqual([ image ]);

    modeling.setFigure(element('view-1-actor'), 'icon', image);

    const xml = await save();
    expect(xml.match(/<am:image /g)).toHaveLength(1);
    expect(xml).toContain(`am:imageRef="${ image.id }"`);

    // after the documentation and before the elements
    expect(xml.indexOf('<am:images>')).toBeLessThan(xml.indexOf('<elements>'));

    const again = await open(xml),
          [ read ] = getImages(again.model);

    expect(read.name).toBe(name);
    expect(read.content).toBe(content);
    expect(getNodeImage(again.element('view-1-actor'))).toBe(read);
    expect(await again.save()).toBe(xml);

    // no identifier is given twice
    expect(again.get('moddle').ids.assigned(image.id)).toBeTruthy();
  });

  it('is valid in a model with a documentation and properties', async () => {
    const { modeling, model, save } = await open();
    modeling.updateConcept(model, { documentation: 'About' });
    modeling.updateConceptProperties(model, [ { name: 'Owner', value: 'Ann' } ]);
    modeling.addImage({ name: 'a', content: cleanSVG(WIDE) });

    await save();
  });

  it('is undone: no empty list stays', async () => {
    const { modeling, model, get, save } = await open();
    const before = await save();

    const image = modeling.addImage({ name: 'a', content: cleanSVG(WIDE) });
    modeling.renameImage(image, 'b');
    expect(image.name).toBe('b');

    get('commandStack').undo();
    expect(image.name).toBe('a');
    get('commandStack').undo();
    expect(model.images).toBeUndefined();
    expect(await save()).toBe(before);

    get('commandStack').redo();
    expect(getImages(model)).toEqual([ image ]);
  });

  it('draws the image as the figure, with its proportions, and undoes it in one step', async () => {
    const { modeling, element, gfx, get, save } = await open();
    const shape = element('view-1-actor'),
          image = modeling.addImage({ name: 'a', content: cleanSVG(WIDE) }),
          before = { x: shape.x, y: shape.y, width: shape.width, height: shape.height },
          xml = await save();

    modeling.setFigure(shape, 'icon', image);

    expect(getImageRatio(image)).toBe(2);
    expect(shape.height).toBe(before.height);
    expect(shape.width).toBe(before.height * 2);
    expect(shape.style.textPosition).toBe('bottom');
    expect(getFigureTextBox(get('pathMap'), shape).outer).toBe('under');

    const drawn = gfx('view-1-actor').querySelector('.djs-visual image');
    expect(drawn.getAttribute('href')).toMatch(/^data:image\/svg\+xml/);
    expect(Number(drawn.getAttribute('width'))).toBe(shape.width);

    // the icon of the element is not drawn
    expect(gfx('view-1-actor').querySelector('.djs-visual path')).toBe(null);

    get('commandStack').undo();
    expect(shape).toMatchObject(before);
    expect(await save()).toBe(xml);
  });

  it('draws the image in the corner of a box', async () => {
    const { modeling, element, gfx } = await open();
    const shape = element('view-1-actor'),
          image = modeling.addImage({ name: 'a', content: cleanSVG(WIDE) }),
          width = shape.width;

    modeling.setFigure(shape, undefined, image);

    const drawn = gfx('view-1-actor').querySelector('.djs-visual image');
    expect(Number(drawn.getAttribute('width'))).toBe(18);
    expect(gfx('view-1-actor').querySelector('.djs-visual rect')).not.toBe(null);
    expect(shape.width).toBe(width);

    // a change of figure keeps the image, a choice of icon keeps the figure
    modeling.setFigure(shape, 'icon');
    expect(getNodeImage(shape)).toBe(image);
    modeling.setFigure(shape, 'icon', null);
    expect(getNodeImage(shape)).toBeUndefined();
    expect(shape.businessObject.figure).toBe('icon');
    expect(gfx('view-1-actor').querySelector('.djs-visual image')).toBe(null);
  });

  it('changes the image of a figure, and keeps its height', async () => {
    const { modeling, element } = await open();
    const shape = element('view-1-actor'),
          height = shape.height;

    modeling.setFigure(shape, 'icon', modeling.addImage({ name: 'a', content: cleanSVG(WIDE) }));
    modeling.setFigure(shape, 'icon', modeling.addImage({ name: 'b', content: cleanSVG(SQUARE) }));

    expect(shape.height).toBe(height);
    expect(shape.width).toBe(height);
    expect(shape.style.textPosition).toBe('bottom');
  });

  it('removes an image from all the views, opened or not', async () => {
    const { diagram, modeling, model, element, gfx, get, save } = await open();
    const image = modeling.addImage({ name: 'a', content: cleanSVG(WIDE) }),
          other = modeling.addImage({ name: 'b', content: cleanSVG(SQUARE) });

    modeling.setFigure(element('view-1-actor'), 'icon', image);

    // a view that was never opened
    const hidden = diagram.get('moddle').create('archimate:Diagram', { identifier: 'hidden', name: 'Hidden' }),
          node = diagram.get('moddle').create('archimate:Element', {
            identifier: 'hidden-node', x: 0, y: 0, w: 120, h: 55, figure: 'icon', imageRef: image,
            elementRef: element('view-1-actor').businessObject.elementRef
          });

    hidden.node = [ node ];
    const views = model.views.diagrams;
    views.view.push(hidden);

    const before = await save();

    modeling.removeImage(image);

    expect(getImages(model)).toEqual([ other ]);
    expect(node.imageRef).toBeUndefined();
    expect(getNodeImage(element('view-1-actor'))).toBeUndefined();
    expect(gfx('view-1-actor').querySelector('.djs-visual image')).toBe(null);
    expect(await save()).not.toContain('am:imageRef');

    get('commandStack').undo();
    expect(await save()).toBe(before);
    expect(gfx('view-1-actor').querySelector('.djs-visual image')).not.toBe(null);
  });

  it('files the images in folders, saved and undone', async () => {
    const { modeling, model, get, save } = await open(),
          before = await save();

    // a library with folders only
    const logos = modeling.addImageFolder('Logos'),
          cloud = modeling.addImageFolder('Cloud', logos);

    expect(getImageFolders((await open(await save())).model)).toHaveLength(2);

    const image = modeling.addImage({ name: 'a', content: cleanSVG(WIDE), folder: cloud }),
          other = modeling.addImage({ name: 'b', content: cleanSVG(SQUARE) });

    expect(getFolderPath(image.folderRef)).toEqual([ logos, cloud ]);

    // not in itself, nor in a folder it holds, nor where it is
    expect(canMoveToFolder(logos, logos)).toBe(false);
    expect(canMoveToFolder(logos, cloud)).toBe(false);
    expect(canMoveToFolder(other, undefined)).toBe(false);
    expect(() => modeling.moveImage(logos, cloud)).toThrow();

    modeling.moveImage(other, logos);

    const filed = await save(),
          again = await open(filed),
          [ first, second ] = getImages(again.model);

    expect(getFolderPath(first.folderRef).map(({ name }) => name)).toEqual([ 'Logos', 'Cloud' ]);
    expect(second.folderRef.name).toBe('Logos');
    expect(await again.save()).toBe(filed);

    // what a removed folder holds goes up
    modeling.removeImageFolder(logos);
    expect(cloud.folderRef).toBeUndefined();
    expect(other.folderRef).toBeUndefined();
    expect(image.folderRef).toBe(cloud);
    await save();

    get('commandStack').undo();
    expect(await save()).toBe(filed);

    while (get('commandStack').canUndo()) {
      get('commandStack').undo();
    }

    expect(model.images).toBeUndefined();
    expect(await save()).toBe(before);
  });

  it('reads folders that hold each other', () => {
    const a = {}, b = { folderRef: a };
    a.folderRef = b;
    expect(getFolderPath(a)).toEqual([ b, a ]);
  });

  it('exports the image with the view', async () => {
    const { diagram, modeling, element } = await open();
    modeling.setFigure(element('view-1-actor'), 'icon', modeling.addImage({ name: 'a', content: cleanSVG(WIDE) }));

    const { svg } = await diagram.saveSVG();
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('image').getAttribute('href'))
      .toMatch(/^data:image\/svg\+xml/);
  });
});

describe('image library window', () => {

  // the buttons of an open window would be found by the next test
  afterEach(async () => {
    library()?.querySelector('.bio-properties-panel-popup__close').click();
    await rendered();
  });

  const library = () => document.querySelector('.ajs-image-library'),
        tiles = () => [ ...library().querySelectorAll('[data-image-id]') ];

  async function openLibrary() {
    const diagram = await open();

    diagram.get('selection').select(diagram.element('view-1-actor'));
    await rendered();
    diagram.details.querySelector('[data-group-id="group-figure"] .bio-properties-panel-group-header').click();
    await rendered();

    const chooseButton = () => diagram.details.querySelector('.ajs-figure-image-choose');

    await userEvent.click(chooseButton());
    await rendered();

    return { ...diagram, chooseButton };
  }

  async function load(...files) {
    await userEvent.upload(library().querySelector('input[type="file"]'), files);
    await expect.poll(() => library().querySelector('.ajs-image-library-errors') || tiles().length).toBeTruthy();
    await rendered();
  }

  const button = (name) => library().querySelector('.ajs-image-library-' + name);

  it('changes the node with Apply only', async () => {
    const { element, model, details, chooseButton, gfx, get } = await openLibrary(),
          shape = element('view-1-actor'),
          hrefs = () => [ ...details.querySelectorAll('.ajs-figures image'), ...gfx('view-1-actor').querySelectorAll('.djs-visual image') ]
            .map((image) => decodeURIComponent(image.getAttribute('href')));

    // nothing to apply, nothing to scroll
    expect(button('apply')).toBe(null);
    expect(button('cancel')).toBe(null);
    expect(button('grid')).toBe(null);
    expect(getComputedStyle(library().querySelector('.bio-properties-panel-popup__body')).overflow).toBe('hidden');

    // a loaded image is picked, not given
    await load(svgFile(WIDE, 'Wide.svg'));
    expect(tiles()[0].querySelector('.ajs-image-library-choose').getAttribute('aria-pressed')).toBe('true');
    expect(getNodeImage(shape)).toBeUndefined();
    expect(hrefs()).toEqual([]);

    await userEvent.click(button('apply'));
    await rendered();
    expect(library()).toBe(null);
    expect(hrefs()).toHaveLength(3);
    expect(hrefs().every((href) => href.includes('red'))).toBe(true);

    // Cancel: the image stays in the library, the node does not change
    await userEvent.click(chooseButton());
    await rendered();
    expect(button('apply')).toBe(null);
    await load(svgFile(SQUARE, 'Square.svg'));
    await userEvent.click(button('cancel'));
    await rendered();
    expect(library()).toBe(null);
    expect(getImages(model)).toHaveLength(2);
    expect(hrefs().every((href) => href.includes('red'))).toBe(true);

    // a click only picks; the image of the node again, or the removal of the picked one: nothing to apply
    await userEvent.click(chooseButton());
    await rendered();
    const pick = async (index) => {
      await userEvent.click(tiles()[index].querySelector('.ajs-image-library-choose'));
      await rendered();
    };
    await pick(1);
    expect(hrefs().every((href) => href.includes('red'))).toBe(true);
    await pick(0);
    expect(button('apply')).toBe(null);
    await pick(1);
    await userEvent.click(tiles()[1].querySelector('.bio-properties-panel-remove-entry'));
    await rendered();
    expect(button('apply')).toBe(null);
    get('commandStack').undo();
    await rendered();

    await pick(1);
    await userEvent.click(button('apply'));
    await rendered();
    expect(hrefs()).toHaveLength(3);
    expect(hrefs().every((href) => href.includes('circle'))).toBe(true);
    expect(chooseButton().textContent).toBe('Square');

    // one step
    get('commandStack').undo();
    await rendered();
    expect(hrefs().every((href) => href.includes('red'))).toBe(true);
  });

  it('loads images and gives one to the node', async () => {
    const { element, model, details, chooseButton, get } = await openLibrary();
    expect(library().textContent).toContain('No image in the model library');

    await load(svgFile(WIDE, 'Wide.svg'), svgFile(SQUARE, 'Square.svg'), svgFile(WIDE, 'Copy.svg'), svgFile('<svg', 'Bad.svg'));

    expect(getImages(model).map(({ name }) => name)).toEqual([ 'Wide', 'Square' ]);
    expect(library().querySelector('[role="alert"]').textContent).toBe('Bad.svg: this file cannot be read.');

    await userEvent.click(tiles()[0].querySelector('.ajs-image-library-choose'));
    await userEvent.click(button('apply'));
    await rendered();

    expect(library()).toBe(null);
    expect(getNodeImage(element('view-1-actor'))).toBe(getImages(model)[0]);
    expect(element('view-1-actor').businessObject.figure).toBe('icon');
    expect(chooseButton().textContent).toBe('Wide');
    expect(details.querySelectorAll('.ajs-figures image')).toHaveLength(2);

    // the use is counted, and the box stays when it was chosen
    await userEvent.click(details.querySelector('[data-figure="box"]'));
    await userEvent.click(chooseButton());
    await rendered();
    expect(tiles()[0].querySelector('.bio-properties-panel-list-badge').textContent).toBe('1');
    expect(tiles()[0].querySelector('.ajs-image-library-choose').getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(tiles()[1].querySelector('.ajs-image-library-choose'));
    await userEvent.click(button('apply'));
    await rendered();
    expect(getNodeImage(element('view-1-actor'))).toBe(getImages(model)[1]);
    expect(element('view-1-actor').businessObject.figure).toBeUndefined();

    // back to the icon of the element
    await userEvent.click(details.querySelector('.ajs-figure-image .ajs-icon-button'));
    await rendered();
    expect(getNodeImage(element('view-1-actor'))).toBeUndefined();
    expect(get('commandStack').canUndo()).toBe(true);
  });

  it('filters, renames and removes', async () => {
    const { model } = await openLibrary();
    await load(svgFile(WIDE, 'Réseau.svg'), svgFile(SQUARE, 'Square.svg'));

    const filter = library().querySelector('input[type="search"]');
    await userEvent.fill(filter, 'RES');
    await rendered();
    expect(tiles()).toHaveLength(1);

    const name = tiles()[0].querySelector('input');
    await userEvent.fill(name, 'Network');
    await userEvent.keyboard('{Enter}');
    await rendered();
    expect(getImages(model)[0].name).toBe('Network');

    // no longer in the filter
    expect(tiles()).toHaveLength(0);
    await userEvent.fill(filter, '');
    await rendered();

    // an empty name is not saved
    await userEvent.fill(tiles()[0].querySelector('input'), '');
    await userEvent.keyboard('{Enter}');
    await rendered();
    expect(tiles()[0].querySelector('input').value).toBe('Network');

    await userEvent.click(tiles()[0].querySelector('.bio-properties-panel-remove-entry'));
    await rendered();
    expect(getImages(model).map(image => image.name)).toEqual([ 'Square' ]);
  });

  it('creates folders, and moves images by drag and drop', async () => {
    const { model, get } = await openLibrary(),
          folders = () => [ ...library().querySelectorAll('[data-folder-id]') ],
          steps = () => [ ...library().querySelectorAll('.ajs-image-library-path button') ],
          picture = (tile) => tile.querySelector('.ajs-image-library-choose');

    await userEvent.click(button('create-folder'));
    await rendered();

    // its name is ready to be typed
    await userEvent.keyboard('Logos{Enter}');
    await rendered();

    // Enter leaves the field, not the window
    expect(document.activeElement).toBe(library().querySelector('.ajs-image-library-content'));
    expect(getImageFolders(model).map(({ name }) => name)).toEqual([ 'Logos' ]);

    await load(svgFile(WIDE, 'Wide.svg'));
    await userEvent.dragAndDrop(picture(tiles()[0]), picture(folders()[0]));
    await rendered();
    expect(getImages(model)[0].folderRef).toBe(getImageFolders(model)[0]);
    expect(tiles()).toHaveLength(0);

    // the filter looks in all the folders
    await userEvent.fill(library().querySelector('input[type="search"]'), 'wid');
    await rendered();
    expect(tiles()).toHaveLength(1);
    await userEvent.fill(library().querySelector('input[type="search"]'), '');
    await rendered();

    // in the folder: a loaded image goes in it
    await userEvent.click(picture(folders()[0]));
    await rendered();
    expect(steps().map((step) => step.textContent)).toEqual([ 'Library', 'Logos' ]);
    await userEvent.upload(library().querySelector('input[type="file"]'), svgFile(SQUARE, 'Square.svg'));
    await expect.poll(() => tiles().length).toBe(2);
    expect(getImages(model)[1].folderRef).toBe(getImageFolders(model)[0]);

    // back to the root with the path
    await userEvent.dragAndDrop(picture(tiles()[0]), steps()[0]);
    await rendered();
    expect(getImages(model)[0].folderRef).toBeUndefined();

    // a folder that is undone closes
    while (getImageFolders(model).length) {
      get('commandStack').undo();
    }
    await rendered();
    expect(steps()).toHaveLength(0);
    expect(library().textContent).toContain('No image in the model library');
  });
});
