// createCamera.jsx
// Standalone reusable script: create a 3D Camera (1-node or 2-node) in After Effects,
// with optional 3D Null Controller Rig, Depth of Field, batch 3D layer conversion, and eased keyframes.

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
    throw new Error("Target composition not found and no active composition");
}

function _clampInf(val) {
    var n = parseFloat(val);
    if (isNaN(n)) return 50;
    return Math.max(0.1, Math.min(100, n));
}

function createCamera(args) {
    try {
        args = args || {};
        var comp = _resolveComp(args);
        var name = args.name || "Camera";
        var oneNode = !!args.oneNode;
        var useNullController = !!args.useNullController;

        var zoom;
        if (args.zoom !== undefined && args.zoom !== null) zoom = parseFloat(args.zoom);
        else if (args.focalLengthMm !== undefined && args.focalLengthMm !== null) zoom = (comp.width / 36.0) * parseFloat(args.focalLengthMm);
        else zoom = comp.width * (1777.78 / 1920.0);

        var enabled3DLayers = [];
        if (args.enable3DForLayers === "allVisual") {
            for (var li = 1; li <= comp.numLayers; li++) {
                var lyr = comp.layer(li);
                if (!(lyr instanceof CameraLayer) && !(lyr instanceof LightLayer) && lyr.hasVideo && !lyr.adjustmentLayer) {
                    if (!lyr.threeDLayer) { try { lyr.threeDLayer = true; enabled3DLayers.push(lyr.name); } catch (e) {} }
                }
            }
        } else if (args.enable3DForLayers instanceof Array) {
            for (var idxI = 0; idxI < args.enable3DForLayers.length; idxI++) {
                var ref = args.enable3DForLayers[idxI];
                var targetL = null;
                if (typeof ref === "number") targetL = comp.layer(ref);
                else {
                    for (var j = 1; j <= comp.numLayers; j++) if (comp.layer(j).name === String(ref)) { targetL = comp.layer(j); break; }
                }
                if (targetL && !(targetL instanceof CameraLayer) && !(targetL instanceof LightLayer)) {
                    targetL.threeDLayer = true;
                    enabled3DLayers.push(targetL.name);
                }
            }
        }

        var cameraLayer = comp.layers.addCamera(name, [comp.width / 2, comp.height / 2]);
        var camOpts = cameraLayer.property("ADBE Camera Options Group");
        camOpts.property("ADBE Camera Zoom").setValue(zoom);
        if (oneNode) cameraLayer.autoOrient = AutoOrientType.NO_AUTO_ORIENT;

        if (args.depthOfField !== undefined) camOpts.property("ADBE Camera Depth of Field").setValue(args.depthOfField ? 1 : 0);
        if (args.focusDistance !== undefined) camOpts.property("ADBE Camera Focus Distance").setValue(parseFloat(args.focusDistance));
        if (args.aperture !== undefined) camOpts.property("ADBE Camera Aperture").setValue(parseFloat(args.aperture));
        if (args.blurLevel !== undefined) camOpts.property("ADBE Camera Blur Level").setValue(parseFloat(args.blurLevel));

        var camTr = cameraLayer.property("ADBE Transform Group");
        var rigNull = null;
        if (useNullController) {
            rigNull = comp.layers.addNull();
            rigNull.name = args.rigName || (name + " Controller");
            rigNull.threeDLayer = true;
            var rigTr = rigNull.property("ADBE Transform Group");
            var rigPos = (args.rigPosition && args.rigPosition.length >= 3) ? args.rigPosition : [comp.width / 2, comp.height / 2, 0];
            rigTr.property("ADBE Position").setValue(rigPos);
            camTr.property("ADBE Position").setValue([rigPos[0], rigPos[1], rigPos[2] - zoom]);
            if (!oneNode) camTr.property("ADBE Anchor Point").setValue([rigPos[0], rigPos[1], rigPos[2]]);
            cameraLayer.parent = rigNull;
            if (args.rigRotation !== undefined) {
                if (args.rigRotation instanceof Array && args.rigRotation.length >= 3) {
                    rigTr.property("ADBE Rotate X").setValue(parseFloat(args.rigRotation[0]));
                    rigTr.property("ADBE Rotate Y").setValue(parseFloat(args.rigRotation[1]));
                    rigTr.property("ADBE Rotate Z").setValue(parseFloat(args.rigRotation[2]));
                } else rigTr.property("ADBE Rotate Z").setValue(parseFloat(args.rigRotation));
            }
        } else {
            var camPos = (args.position && args.position.length >= 3) ? args.position : [comp.width / 2, comp.height / 2, -zoom];
            camTr.property("ADBE Position").setValue(camPos);
            if (!oneNode) {
                var poi = (args.pointOfInterest && args.pointOfInterest.length >= 3) ? args.pointOfInterest : [comp.width / 2, comp.height / 2, 0];
                camTr.property("ADBE Anchor Point").setValue(poi);
            }
        }

        if (args.rotation !== undefined) {
            if (args.rotation instanceof Array && args.rotation.length >= 3) {
                camTr.property("ADBE Rotate X").setValue(parseFloat(args.rotation[0]));
                camTr.property("ADBE Rotate Y").setValue(parseFloat(args.rotation[1]));
                camTr.property("ADBE Rotate Z").setValue(parseFloat(args.rotation[2]));
            } else camTr.property("ADBE Rotate Z").setValue(parseFloat(args.rotation));
        }

        function applyTiming(lyr) {
            if (args.startTime !== undefined) lyr.startTime = parseFloat(args.startTime);
            if (args.inPoint !== undefined) lyr.inPoint = parseFloat(args.inPoint);
            if (args.outPoint !== undefined) lyr.outPoint = parseFloat(args.outPoint);
            else if (args.duration !== undefined && parseFloat(args.duration) > 0) lyr.outPoint = lyr.inPoint + parseFloat(args.duration);
        }
        applyTiming(cameraLayer);
        if (rigNull) applyTiming(rigNull);

        function applyAnim(targetLayer, kfSpec, easeInf) {
            if (!kfSpec) return;
            var tr = targetLayer.property("ADBE Transform Group");
            var propMap = {
                position: tr.property("ADBE Position"),
                pointOfInterest: (!oneNode && targetLayer instanceof CameraLayer) ? tr.property("ADBE Anchor Point") : null,
                rotationX: tr.property("ADBE Rotate X"),
                rotationY: tr.property("ADBE Rotate Y"),
                rotationZ: tr.property("ADBE Rotate Z"),
                zoom: (targetLayer instanceof CameraLayer) ? targetLayer.property("ADBE Camera Options Group").property("ADBE Camera Zoom") : null
            };
            var inInf = (easeInf && easeInf.length >= 2) ? _clampInf(easeInf[0]) : 65;
            var outInf = (easeInf && easeInf.length >= 2) ? _clampInf(easeInf[1]) : 45;
            for (var key in propMap) {
                if (!propMap.hasOwnProperty(key)) continue;
                var prop = propMap[key];
                var pairs = kfSpec[key];
                if (!prop || !pairs || !(pairs instanceof Array)) continue;
                for (var k = 0; k < pairs.length; k++) {
                    var pair = pairs[k];
                    prop.setValueAtTime(parseFloat(pair instanceof Array ? pair[0] : pair.timeInSeconds), pair instanceof Array ? pair[1] : pair.value);
                }
                if (easeInf !== false) {
                    var spatial = (prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL);
                    for (var ki = 1; ki <= prop.numKeys; ki++) {
                        var kv = prop.keyValue(ki);
                        var dims = spatial ? 1 : ((kv instanceof Array) ? kv.length : 1);
                        var eIn = [], eOut = [];
                        for (var d = 0; d < dims; d++) { eIn.push(new KeyframeEase(0, inInf)); eOut.push(new KeyframeEase(0, outInf)); }
                        prop.setTemporalEaseAtKey(ki, eIn, eOut);
                    }
                }
            }
        }
        if (args.cameraKeyframes) applyAnim(cameraLayer, args.cameraKeyframes, args.easeInfluence);
        if (rigNull && args.rigKeyframes) applyAnim(rigNull, args.rigKeyframes, args.easeInfluence);

        var resp = {
            status: "success",
            composition: comp.name,
            layer: { name: cameraLayer.name, index: cameraLayer.index, zoom: camOpts.property("ADBE Camera Zoom").value, oneNode: oneNode }
        };
        if (rigNull) resp.rigController = { name: rigNull.name, index: rigNull.index };
        if (enabled3DLayers.length > 0) resp.enabled3DLayers = enabled3DLayers;
        return JSON.stringify(resp, null, 2);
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
    $.write(createCamera(args));
})();
