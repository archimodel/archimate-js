import { getImageFolders, getImages } from '../../../util/ImageUtil';

import { removeFromLibrary } from './AddImageHandler';
import { setFolder } from './MoveImageHandler';

/**
 * Remove a folder of the library, not what it holds: its images and its folders go to the folder
 * above it, or to the root, as in the Explorer.
 *
 * Context: { folder }
 */
export default function RemoveImageFolderHandler(canvas) {
  this._canvas = canvas;
}

RemoveImageFolderHandler.$inject = [ 'canvas' ];

RemoveImageFolderHandler.prototype.canExecute = function(context) {
  return getImageFolders(this._canvas.getRootElement().modelRef).includes(context.folder);
};

RemoveImageFolderHandler.prototype.execute = function(context) {
  var model = context.model = context.model || this._canvas.getRootElement().modelRef,
      folder = context.folder;

  context.content = getImageFolders(model).concat(getImages(model)).filter(function(object) {
    return object.folderRef === folder;
  });

  context.content.forEach(function(object) {
    setFolder(object, folder.folderRef);
  });

  context.list = model.images;
  context.index = removeFromLibrary(model, 'folder', folder);

  return [];
};

RemoveImageFolderHandler.prototype.revert = function(context) {
  context.model.images = context.list;
  context.list.folder.splice(context.index, 0, context.folder);

  context.content.forEach(function(object) {
    setFolder(object, context.folder);
  });

  return [];
};
