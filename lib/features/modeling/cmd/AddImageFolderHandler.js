import { ARCHIMODEL_IMAGE_FOLDER } from '../../../metamodel/Concept';
import { newIdentifier } from '../../../util/IdUtil';

import { addToLibrary, removeFromLibrary } from './AddImageHandler';

/**
 * Add a folder to the library of images of the model.
 *
 * Context: { name, parent }; then folder: the new one
 *   - parent: the folder that holds it, nothing at the root
 */
export default function AddImageFolderHandler(canvas, moddle) {
  this._canvas = canvas;
  this._moddle = moddle;
}

AddImageFolderHandler.$inject = [ 'canvas', 'moddle' ];

AddImageFolderHandler.prototype.canExecute = function(context) {
  return !!context.name;
};

AddImageFolderHandler.prototype.execute = function(context) {
  var moddle = this._moddle;

  context.model = context.model || this._canvas.getRootElement().modelRef;

  if (!context.folder) {
    context.folder = moddle.create(ARCHIMODEL_IMAGE_FOLDER, { name: context.name });
    context.folder.identifier = newIdentifier(moddle.ids, context.folder);

    if (context.parent) {
      context.folder.folderRef = context.parent;
    }
  }

  addToLibrary(context.model, 'folder', context.folder, moddle);

  return [];
};

AddImageFolderHandler.prototype.revert = function(context) {
  removeFromLibrary(context.model, 'folder', context.folder);

  return [];
};
