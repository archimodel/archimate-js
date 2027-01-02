import { ARCHIMODEL_IMAGE, ARCHIMODEL_IMAGES } from '../../../metamodel/Concept';
import { newIdentifier } from '../../../util/IdUtil';
import { getImageFolders, getImages } from '../../../util/ImageUtil';

/**
 * Add an image to the library of the model (am:images).
 *
 * Context: { name, content, folder }; then image: the new one
 *   - folder: the folder of the library that gets it, nothing for the root
 */
export default function AddImageHandler(canvas, moddle) {
  this._canvas = canvas;
  this._moddle = moddle;
}

AddImageHandler.$inject = [ 'canvas', 'moddle' ];

AddImageHandler.prototype.canExecute = function(context) {
  return !!context.name && !!context.content;
};

AddImageHandler.prototype.execute = function(context) {
  var model = context.model = context.model || this._canvas.getRootElement().modelRef,
      moddle = this._moddle;

  if (!context.image) {
    context.image = moddle.create(ARCHIMODEL_IMAGE, { name: context.name, content: context.content });
    context.image.identifier = newIdentifier(moddle.ids, context.image);

    if (context.folder) {
      context.image.folderRef = context.folder;
    }
  }

  addToLibrary(model, 'image', context.image, moddle);

  return [];
};

AddImageHandler.prototype.revert = function(context) {
  removeFromLibrary(context.model, 'image', context.image);

  return [];
};

/**
 * @param {ModdleElement} model
 * @param {'image'|'folder'} kind
 * @param {ModdleElement} object
 * @param {Moddle} moddle
 */
export function addToLibrary(model, kind, object, moddle) {
  if (!model.images) {
    model.images = moddle.create(ARCHIMODEL_IMAGES);
    model.images.$parent = model;
  }

  object.$parent = model.images;
  model.images.get(kind).push(object);
}

/**
 * @param {ModdleElement} model
 * @param {'image'|'folder'} kind
 * @param {ModdleElement} object
 *
 * @return {number} the index it had
 */
export function removeFromLibrary(model, kind, object) {
  var list = model.images[kind],
      index = list.indexOf(object);

  list.splice(index, 1);

  // the file has no empty library
  if (!getImages(model).length && !getImageFolders(model).length) {
    delete model.images;
  }

  return index;
}
