// setLayerHierarchy.jsx
// Standalone reusable script: layer parenting (with safe local-transform override),
// AE 2023+ arbitrary track matte, stack order, motionBlur, anchorPoint, and independent timing.

function _resolveComp(args) {
    if (args.compIndex !== undefined && args.compIndex !== null) {
        var c = app.project.item(parseInt(args.compIndex, 10));
        if (c instanceof CompItem) return c;
    }
    if (args.compName) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof CompItem && it.name === args.compName) return it;
        }
    }
    if (app.project.activeItem instanceof CompItem) return app.project.activeItem;
    throw new Error("Target composition not found");
}

function _resolveLayer(comp, args) {
    if (args.layerIndex !== undefined && args.layerIndex !== null) return comp.layer(parseInt(args.layerIndex, 10));
    if (args.layerName) {
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name === args.layerName) return comp.layer(i);
        }
    }
    if (comp.selectedLayers && comp.selectedLayers.length > 0) return comp.selectedLayers[0];
    throw new Error("Target layer not found");
}

function setLayerHierarchy(args) {
    try {
        args = args || {};
        var comp = _resolveComp(args);
        var layer = _resolveLayer(comp, args);
        var changed = [];

        if (args.clearParent) {
            layer.parent = null;
            changed.push("clearParent");
        } else if (args.parentLayerIndex !== undefined || args.parentLayerName) {
            var parentLayer = _resolveLayer(comp, { layerIndex: args.parentLayerIndex, layerName: args.parentLayerName });
            layer.parent = parentLayer;
            changed.push("parent");
            var lTr = layer.property("ADBE Transform Group");
            if (args.resetLocalTransform) {
                lTr.property("ADBE Position").setValue(layer.threeDLayer ? [0, 0, 0] : [0, 0]);
                if (layer.threeDLayer) {
                    lTr.property("ADBE Orientation").setValue([0, 0, 0]);
                    lTr.property("ADBE Rotate X").setValue(0);
                    lTr.property("ADBE Rotate Y").setValue(0);
                }
                lTr.property("ADBE Rotate Z").setValue(0);
                lTr.property("ADBE Scale").setValue(layer.threeDLayer ? [100, 100, 100] : [100, 100]);
                changed.push("resetLocalTransform");
            }
            if (args.localPosition) { lTr.property("ADBE Position").setValue(args.localPosition); changed.push("localPosition"); }
            if (args.localRotation !== undefined) { lTr.property("ADBE Rotate Z").setValue(parseFloat(args.localRotation)); changed.push("localRotation"); }
            if (args.localScale) { lTr.property("ADBE Scale").setValue(args.localScale); changed.push("localScale"); }
        }

        if (args.trackMatteType !== undefined && args.trackMatteType !== null) {
            var matteMap = { "none": TrackMatteType.NO_TRACK_MATTE, "alpha": TrackMatteType.ALPHA, "alphaInverted": TrackMatteType.ALPHA_INVERTED, "luma": TrackMatteType.LUMA, "lumaInverted": TrackMatteType.LUMA_INVERTED };
            var mType = matteMap[args.trackMatteType];
            if (mType === undefined) throw new Error("Invalid trackMatteType: " + args.trackMatteType);
            if (mType === TrackMatteType.NO_TRACK_MATTE) {
                if (typeof layer.removeTrackMatte === "function") layer.removeTrackMatte();
                else layer.trackMatteType = TrackMatteType.NO_TRACK_MATTE;
                changed.push("removeTrackMatte");
            } else if ((args.trackMatteLayerIndex !== undefined || args.trackMatteLayerName) && typeof layer.setTrackMatte === "function") {
                var matteLayer = _resolveLayer(comp, { layerIndex: args.trackMatteLayerIndex, layerName: args.trackMatteLayerName });
                layer.setTrackMatte(matteLayer, mType);
                if (args.keepMatteVisible) matteLayer.enabled = true;
                changed.push("setTrackMatte");
            } else {
                layer.trackMatteType = mType;
                changed.push("trackMatteType");
            }
        }

        if (args.moveToBeginning) { layer.moveToBeginning(); changed.push("moveToBeginning"); }
        else if (args.moveToEnd) { layer.moveToEnd(); changed.push("moveToEnd"); }
        else if (args.moveBeforeLayerIndex !== undefined) { layer.moveBefore(comp.layer(parseInt(args.moveBeforeLayerIndex, 10))); changed.push("moveBefore"); }
        else if (args.moveAfterLayerIndex !== undefined) { layer.moveAfter(comp.layer(parseInt(args.moveAfterLayerIndex, 10))); changed.push("moveAfter"); }

        if (args.anchorPoint) { layer.property("ADBE Transform Group").property("ADBE Anchor Point").setValue(args.anchorPoint); changed.push("anchorPoint"); }
        if (args.motionBlur !== undefined) { layer.motionBlur = !!args.motionBlur; changed.push("motionBlur"); }
        if (args.collapseTransformation !== undefined && layer.canSetCollapseTransformation) { layer.collapseTransformation = !!args.collapseTransformation; changed.push("collapseTransformation"); }
        if (args.adjustmentLayer !== undefined) { layer.adjustmentLayer = !!args.adjustmentLayer; changed.push("adjustmentLayer"); }
        if (args.guideLayer !== undefined) { layer.guideLayer = !!args.guideLayer; changed.push("guideLayer"); }
        if (args.locked !== undefined) { layer.locked = !!args.locked; changed.push("locked"); }
        if (args.label !== undefined) { layer.label = parseInt(args.label, 10); changed.push("label"); }
        if (args.startTime !== undefined) { layer.startTime = parseFloat(args.startTime); changed.push("startTime"); }
        if (args.inPoint !== undefined) { layer.inPoint = parseFloat(args.inPoint); changed.push("inPoint"); }
        if (args.outPoint !== undefined) { layer.outPoint = parseFloat(args.outPoint); changed.push("outPoint"); }

        return JSON.stringify({
            status: "success",
            composition: comp.name,
            layer: { name: layer.name, index: layer.index, parent: layer.parent ? layer.parent.name : null },
            changedProperties: changed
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
    $.write(setLayerHierarchy(args));
})();
