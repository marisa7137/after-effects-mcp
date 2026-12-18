// manageProjectItems.jsx
// Standalone reusable script: create folders, move/rename/delete Project panel items,
// open compositions in the Viewer, and configure comp motionBlur / shutterAngle / bgColor.

function _findOrCreateFolder(folderPath) {
    var parts = String(folderPath).replace(/\\/g, "/").split("/");
    var parentFolder = app.project.rootFolder;
    for (var p = 0; p < parts.length; p++) {
        var part = parts[p];
        if (!part) continue;
        var found = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FolderItem && it.name === part && it.parentFolder === parentFolder) { found = it; break; }
        }
        if (!found) { found = app.project.items.addFolder(part); found.parentFolder = parentFolder; }
        parentFolder = found;
    }
    return parentFolder;
}

function _resolveItem(args) {
    if (args.itemIndex !== undefined) return app.project.item(parseInt(args.itemIndex, 10));
    if (args.itemId !== undefined) {
        for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).id === args.itemId) return app.project.item(i);
    }
    if (args.itemName) {
        for (var j = 1; j <= app.project.numItems; j++) if (app.project.item(j).name === args.itemName) return app.project.item(j);
    }
    throw new Error("Project item not found");
}

function _resolveComp(args) {
    if (args.compIndex !== undefined) return app.project.item(parseInt(args.compIndex, 10));
    if (args.compName) {
        for (var i = 1; i <= app.project.numItems; i++) {
            if (app.project.item(i) instanceof CompItem && app.project.item(i).name === args.compName) return app.project.item(i);
        }
    }
    if (app.project.activeItem instanceof CompItem) return app.project.activeItem;
    throw new Error("Composition not found");
}

function manageProjectItems(args) {
    try {
        args = args || {};
        var action = String(args.action || "").toLowerCase();
        if (action === "createfolder") {
            var folder = _findOrCreateFolder(args.folderPath);
            return JSON.stringify({ status: "success", action: "createFolder", folder: { id: folder.id, name: folder.name } }, null, 2);
        } else if (action === "moveitem") {
            var item = _resolveItem(args);
            item.parentFolder = args.folderPath ? _findOrCreateFolder(args.folderPath) : app.project.rootFolder;
            return JSON.stringify({ status: "success", action: "moveItem", item: item.name, destinationFolder: args.folderPath || "/" }, null, 2);
        } else if (action === "renameitem") {
            var itR = _resolveItem(args);
            var oldName = itR.name;
            itR.name = args.newName;
            return JSON.stringify({ status: "success", action: "renameItem", oldName: oldName, newName: itR.name }, null, 2);
        } else if (action === "deleteitem") {
            var itD = _resolveItem(args);
            var n = itD.name;
            itD.remove();
            return JSON.stringify({ status: "success", action: "deleteItem", deleted: n }, null, 2);
        } else if (action === "opencomp") {
            var comp = _resolveComp(args);
            comp.openInViewer();
            return JSON.stringify({ status: "success", action: "openComp", composition: comp.name }, null, 2);
        } else if (action === "setcompsettings") {
            var c = _resolveComp(args);
            if (args.width !== undefined && args.height !== undefined) { c.width = parseInt(args.width, 10); c.height = parseInt(args.height, 10); }
            if (args.duration !== undefined) c.duration = parseFloat(args.duration);
            if (args.frameRate !== undefined) c.frameRate = parseFloat(args.frameRate);
            if (args.motionBlur !== undefined) c.motionBlur = !!args.motionBlur;
            if (args.shutterAngle !== undefined) c.shutterAngle = parseFloat(args.shutterAngle);
            if (args.shutterPhase !== undefined) c.shutterPhase = parseFloat(args.shutterPhase);
            return JSON.stringify({ status: "success", action: "setCompSettings", composition: c.name, motionBlur: c.motionBlur, shutterAngle: c.shutterAngle }, null, 2);
        }
        throw new Error("Unsupported action: " + args.action);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

(function() {
    var argsFile = new File($.fileName.replace(/[^\\\/]*$/, '') + "../temp/args.json");
    var args = {};
    if (argsFile.exists) {
        argsFile.open("r");
        var content = argsFile.read();
        argsFile.close();
        if (content) { try { args = JSON.parse(content); } catch (e) {} }
    }
    $.write(manageProjectItems(args));
})();
