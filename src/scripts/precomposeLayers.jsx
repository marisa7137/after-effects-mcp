// precomposeLayers.jsx
// Standalone reusable script: precompose selected/specified layers into a nested sub-composition
// and optionally organize it into a Project panel folder.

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

function precomposeLayers(args) {
    try {
        args = args || {};
        var comp = null;
        if (args.compIndex !== undefined) comp = app.project.item(parseInt(args.compIndex, 10));
        else if (args.compName) {
            for (var i = 1; i <= app.project.numItems; i++) {
                if (app.project.item(i) instanceof CompItem && app.project.item(i).name === args.compName) { comp = app.project.item(i); break; }
            }
        }
        if (!comp && app.project.activeItem instanceof CompItem) comp = app.project.activeItem;
        if (!comp) throw new Error("Target composition not found");

        var indices = [];
        if (args.layerIndices && args.layerIndices.length > 0) {
            for (var k = 0; k < args.layerIndices.length; k++) indices.push(parseInt(args.layerIndices[k], 10));
        } else if (args.layerNames && args.layerNames.length > 0) {
            for (var n = 0; n < args.layerNames.length; n++) {
                for (var li = 1; li <= comp.numLayers; li++) {
                    if (comp.layer(li).name === args.layerNames[n]) { indices.push(li); break; }
                }
            }
        } else {
            throw new Error("Must provide layerIndices[] or layerNames[]");
        }

        var moveAll = (args.moveAllAttributes !== undefined) ? !!args.moveAllAttributes : true;
        var newComp = comp.layers.precompose(indices, args.name || "Pre-comp", moveAll);
        if (args.folderName) newComp.parentFolder = _findOrCreateFolder(args.folderName);
        if (args.motionBlur !== undefined) newComp.motionBlur = !!args.motionBlur;
        if (args.shutterAngle !== undefined) newComp.shutterAngle = parseFloat(args.shutterAngle);
        if (args.openNewComp) newComp.openInViewer();

        return JSON.stringify({
            status: "success",
            parentComposition: comp.name,
            precomp: { id: newComp.id, name: newComp.name, width: newComp.width, height: newComp.height, duration: newComp.duration, frameRate: newComp.frameRate }
        }, null, 2);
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
    $.write(precomposeLayers(args));
})();
