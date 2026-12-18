// mcp-bridge-auto.jsx
// Auto-running MCP Bridge panel for After Effects

// Remove #include directives as we define functions below
/*
#include "createComposition.jsx"
#include "createTextLayer.jsx"
#include "createShapeLayer.jsx"
#include "createSolidLayer.jsx"
#include "setLayerProperties.jsx"
*/

// --- Function Definitions ---

// --- createComposition (from createComposition.jsx) --- 
function createComposition(args) {
    try {
        var name = args.name || "New Composition";
        var width = parseInt(args.width) || 1920;
        var height = parseInt(args.height) || 1080;
        var pixelAspect = parseFloat(args.pixelAspect) || 1.0;
        var duration = parseFloat(args.duration) || 10.0;
        var frameRate = parseFloat(args.frameRate) || 30.0;
        var bgColor = args.backgroundColor ? [args.backgroundColor.r/255, args.backgroundColor.g/255, args.backgroundColor.b/255] : [0, 0, 0];
        var newComp = app.project.items.addComp(name, width, height, pixelAspect, duration, frameRate);
        if (args.backgroundColor) {
            newComp.bgColor = bgColor;
        }
        return JSON.stringify({
            status: "success", message: "Composition created successfully",
            composition: { name: newComp.name, id: newComp.id, width: newComp.width, height: newComp.height, pixelAspect: newComp.pixelAspect, duration: newComp.duration, frameRate: newComp.frameRate, bgColor: newComp.bgColor }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- createTextLayer (from createTextLayer.jsx) ---
function createTextLayer(args) {
    try {
        var compName = args.compName || "";
        var text = args.text || "Text Layer";
        var position = args.position || [960, 540]; 
        var fontSize = args.fontSize || 72;
        var color = args.color || [1, 1, 1]; 
        var startTime = args.startTime || 0;
        var duration = args.duration || 5; 
        var fontFamily = args.fontFamily || "Arial";
        var alignment = args.alignment || "center"; 
        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; } 
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }
        var textLayer = comp.layers.addText(text);
        var textProp = textLayer.property("ADBE Text Properties").property("ADBE Text Document");
        var textDocument = textProp.value;
        textDocument.fontSize = fontSize;
        textDocument.fillColor = color;
        textDocument.font = fontFamily;
        if (alignment === "left") { textDocument.justification = ParagraphJustification.LEFT_JUSTIFY; } 
        else if (alignment === "center") { textDocument.justification = ParagraphJustification.CENTER_JUSTIFY; } 
        else if (alignment === "right") { textDocument.justification = ParagraphJustification.RIGHT_JUSTIFY; }
        textProp.setValue(textDocument);
        textLayer.property("Position").setValue(position);
        textLayer.startTime = startTime;
        if (duration > 0) { textLayer.outPoint = startTime + duration; }
        return JSON.stringify({
            status: "success", message: "Text layer created successfully",
            layer: { name: textLayer.name, index: textLayer.index, type: "text", inPoint: textLayer.inPoint, outPoint: textLayer.outPoint, position: textLayer.property("Position").value }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- createShapeLayer (from createShapeLayer.jsx) --- 
function createShapeLayer(args) {
    try {
        var compName = args.compName || "";
        var shapeType = args.shapeType || "rectangle"; 
        var position = args.position || [960, 540]; 
        var size = args.size || [200, 200]; 
        var fillColor = args.fillColor || [1, 0, 0]; 
        var strokeColor = args.strokeColor || [0, 0, 0]; 
        var strokeWidth = args.strokeWidth || 0; 
        var startTime = args.startTime || 0;
        var duration = args.duration || 5; 
        var name = args.name || "Shape Layer";
        var points = args.points || 5; 
        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; } 
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }
        var shapeLayer = comp.layers.addShape();
        shapeLayer.name = name;
        var contents = shapeLayer.property("Contents"); 
        var shapeGroup = contents.addProperty("ADBE Vector Group");
        var groupContents = shapeGroup.property("Contents"); 
        var shapePathProperty;
        if (shapeType === "rectangle") {
            shapePathProperty = groupContents.addProperty("ADBE Vector Shape - Rect");
            shapePathProperty.property("Size").setValue(size);
        } else if (shapeType === "ellipse") {
            shapePathProperty = groupContents.addProperty("ADBE Vector Shape - Ellipse");
            shapePathProperty.property("Size").setValue(size);
        } else if (shapeType === "polygon" || shapeType === "star") { 
            shapePathProperty = groupContents.addProperty("ADBE Vector Shape - Star");
            shapePathProperty.property("Type").setValue(shapeType === "polygon" ? 1 : 2); 
            shapePathProperty.property("Points").setValue(points);
            shapePathProperty.property("Outer Radius").setValue(size[0] / 2);
            if (shapeType === "star") { shapePathProperty.property("Inner Radius").setValue(size[0] / 3); }
        }
        var fill = groupContents.addProperty("ADBE Vector Graphic - Fill");
        fill.property("Color").setValue(fillColor);
        fill.property("Opacity").setValue(100);
        if (strokeWidth > 0) {
            var stroke = groupContents.addProperty("ADBE Vector Graphic - Stroke");
            stroke.property("Color").setValue(strokeColor);
            stroke.property("Stroke Width").setValue(strokeWidth);
            stroke.property("Opacity").setValue(100);
        }
        shapeLayer.property("Position").setValue(position);
        shapeLayer.startTime = startTime;
        if (duration > 0) { shapeLayer.outPoint = startTime + duration; }
        return JSON.stringify({
            status: "success", message: "Shape layer created successfully",
            layer: { name: shapeLayer.name, index: shapeLayer.index, type: "shape", shapeType: shapeType, inPoint: shapeLayer.inPoint, outPoint: shapeLayer.outPoint, position: shapeLayer.property("Position").value }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- createCamera: create a 3D camera (1-node or 2-node), optional 3D Null Rig, DOF, and camera/rig keyframes ---
function createCamera(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var name = args.name || "Camera";
        var oneNode = !!args.oneNode;
        var useNullController = !!args.useNullController;

        // Compute zoom (supports explicit zoom in px OR focalLengthMm on 36mm full-frame sensor)
        var zoom;
        if (args.zoom !== undefined && args.zoom !== null) {
            zoom = parseFloat(args.zoom);
        } else if (args.focalLengthMm !== undefined && args.focalLengthMm !== null) {
            zoom = (comp.width / 36.0) * parseFloat(args.focalLengthMm);
        } else {
            zoom = comp.width * (1777.78 / 1920.0); // ~33.3mm / 1777.78px @ 1920w
        }

        // Optional: enable 3D switch on specified or all visual layers before creating camera
        var enabled3DLayers = [];
        if (args.enable3DForLayers) {
            if (args.enable3DForLayers === "allVisual") {
                for (var li = 1; li <= comp.numLayers; li++) {
                    var lyr = comp.layer(li);
                    if (!(lyr instanceof CameraLayer) && !(lyr instanceof LightLayer) && lyr.hasVideo && !lyr.adjustmentLayer) {
                        if (!lyr.threeDLayer) {
                            try { lyr.threeDLayer = true; enabled3DLayers.push(lyr.name); } catch (e3d) {}
                        }
                    }
                }
            } else if (args.enable3DForLayers instanceof Array) {
                for (var idxI = 0; idxI < args.enable3DForLayers.length; idxI++) {
                    var ref = args.enable3DForLayers[idxI];
                    var targetL = (typeof ref === "number")
                        ? comp.layer(ref)
                        : resolveLayer(comp, { layerName: String(ref) });
                    if (targetL && !(targetL instanceof CameraLayer) && !(targetL instanceof LightLayer)) {
                        targetL.threeDLayer = true;
                        enabled3DLayers.push(targetL.name);
                    }
                }
            }
        }

        var centerPoint = [comp.width / 2, comp.height / 2];
        var cameraLayer = comp.layers.addCamera(name, centerPoint);
        var camOpts = cameraLayer.property("ADBE Camera Options Group");
        camOpts.property("ADBE Camera Zoom").setValue(zoom);

        if (oneNode) {
            cameraLayer.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
        }

        // Depth of Field options
        if (args.depthOfField !== undefined && args.depthOfField !== null) {
            camOpts.property("ADBE Camera Depth of Field").setValue(args.depthOfField ? 1 : 0);
        }
        if (args.focusDistance !== undefined && args.focusDistance !== null) {
            camOpts.property("ADBE Camera Focus Distance").setValue(parseFloat(args.focusDistance));
        }
        if (args.aperture !== undefined && args.aperture !== null) {
            camOpts.property("ADBE Camera Aperture").setValue(parseFloat(args.aperture));
        }
        if (args.blurLevel !== undefined && args.blurLevel !== null) {
            camOpts.property("ADBE Camera Blur Level").setValue(parseFloat(args.blurLevel));
        }

        var camTr = cameraLayer.property("ADBE Transform Group");
        var rigNull = null;

        if (useNullController) {
            rigNull = comp.layers.addNull();
            rigNull.name = args.rigName || (name + " Controller");
            rigNull.threeDLayer = true;
            var rigTr = rigNull.property("ADBE Transform Group");
            var rigPos = (args.rigPosition && args.rigPosition.length >= 3)
                ? args.rigPosition
                : [comp.width / 2, comp.height / 2, 0];
            rigTr.property("ADBE Position").setValue(rigPos);

            // Position camera at exact 1:1 distance (-zoom) relative to rig center BEFORE parenting
            camTr.property("ADBE Position").setValue([rigPos[0], rigPos[1], rigPos[2] - zoom]);
            if (!oneNode) {
                camTr.property("ADBE Anchor Point").setValue([rigPos[0], rigPos[1], rigPos[2]]);
            }
            cameraLayer.parent = rigNull;

            if (args.rigRotation !== undefined && args.rigRotation !== null) {
                if (args.rigRotation instanceof Array && args.rigRotation.length >= 3) {
                    rigTr.property("ADBE Rotate X").setValue(parseFloat(args.rigRotation[0]));
                    rigTr.property("ADBE Rotate Y").setValue(parseFloat(args.rigRotation[1]));
                    rigTr.property("ADBE Rotate Z").setValue(parseFloat(args.rigRotation[2]));
                } else {
                    rigTr.property("ADBE Rotate Z").setValue(parseFloat(args.rigRotation));
                }
            }
        } else {
            var camPos = (args.position && args.position.length >= 3)
                ? args.position
                : [comp.width / 2, comp.height / 2, -zoom];
            camTr.property("ADBE Position").setValue(camPos);

            if (!oneNode) {
                var poi = (args.pointOfInterest && args.pointOfInterest.length >= 3)
                    ? args.pointOfInterest
                    : [comp.width / 2, comp.height / 2, 0];
                camTr.property("ADBE Anchor Point").setValue(poi);
            }
        }

        if (args.rotation !== undefined && args.rotation !== null) {
            if (args.rotation instanceof Array && args.rotation.length >= 3) {
                camTr.property("ADBE Rotate X").setValue(parseFloat(args.rotation[0]));
                camTr.property("ADBE Rotate Y").setValue(parseFloat(args.rotation[1]));
                camTr.property("ADBE Rotate Z").setValue(parseFloat(args.rotation[2]));
            } else {
                camTr.property("ADBE Rotate Z").setValue(parseFloat(args.rotation));
            }
        }

        // Timing options
        function applyLayerTiming(lyr) {
            if (args.startTime !== undefined && args.startTime !== null) lyr.startTime = parseFloat(args.startTime);
            if (args.inPoint !== undefined && args.inPoint !== null) lyr.inPoint = parseFloat(args.inPoint);
            if (args.outPoint !== undefined && args.outPoint !== null) lyr.outPoint = parseFloat(args.outPoint);
            else if (args.duration !== undefined && args.duration !== null && parseFloat(args.duration) > 0) {
                lyr.outPoint = lyr.inPoint + parseFloat(args.duration);
            }
        }
        applyLayerTiming(cameraLayer);
        if (rigNull) applyLayerTiming(rigNull);

        // Helper: apply keyed animation object { position?, pointOfInterest?, rotationX?, rotationY?, rotationZ?, zoom? }
        function applyAnimKeyframes(targetLayer, kfSpec, easeInf) {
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
            var inInf = (easeInf && easeInf.length >= 2) ? clampInfluence(easeInf[0]) : 65;
            var outInf = (easeInf && easeInf.length >= 2) ? clampInfluence(easeInf[1]) : 45;

            for (var key in propMap) {
                if (!propMap.hasOwnProperty(key)) continue;
                var prop = propMap[key];
                var pairs = kfSpec[key];
                if (!prop || !pairs || !(pairs instanceof Array) || pairs.length === 0) continue;
                for (var k = 0; k < pairs.length; k++) {
                    var pair = pairs[k];
                    var tVal = (pair instanceof Array) ? parseFloat(pair[0]) : parseFloat(pair.timeInSeconds);
                    var vVal = (pair instanceof Array) ? pair[1] : pair.value;
                    prop.setValueAtTime(tVal, vVal);
                }
                if (easeInf !== false) {
                    var spatial = isSpatialProperty(prop);
                    for (var ki = 1; ki <= prop.numKeys; ki++) {
                        var kv = prop.keyValue(ki);
                        var dims = spatial ? 1 : ((kv instanceof Array) ? kv.length : 1);
                        var eIn = [], eOut = [];
                        for (var d = 0; d < dims; d++) {
                            eIn.push(new KeyframeEase(0, inInf));
                            eOut.push(new KeyframeEase(0, outInf));
                        }
                        prop.setTemporalEaseAtKey(ki, eIn, eOut);
                    }
                }
            }
        }

        if (args.cameraKeyframes) {
            applyAnimKeyframes(cameraLayer, args.cameraKeyframes, args.easeInfluence);
        }
        if (rigNull && args.rigKeyframes) {
            applyAnimKeyframes(rigNull, args.rigKeyframes, args.easeInfluence);
        }

        var result = {
            name: cameraLayer.name,
            index: cameraLayer.index,
            zoom: camOpts.property("ADBE Camera Zoom").value,
            position: camTr.property("ADBE Position").value,
            oneNode: oneNode,
            depthOfField: !!camOpts.property("ADBE Camera Depth of Field").value
        };
        if (!oneNode) {
            result.pointOfInterest = camTr.property("ADBE Anchor Point").value;
        }

        var response = {
            status: "success",
            message: useNullController ? "3D Camera and Null Controller rig created successfully" : "Camera created successfully",
            composition: comp.name,
            layer: result
        };
        if (rigNull) {
            response.rigController = {
                name: rigNull.name,
                index: rigNull.index,
                position: rigNull.property("ADBE Transform Group").property("ADBE Position").value
            };
        }
        if (enabled3DLayers.length > 0) {
            response.enabled3DLayers = enabled3DLayers;
        }

        return JSON.stringify(response, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() + (error.line ? " (line " + error.line + ")" : "") }, null, 2);
    }
}

// --- duplicateLayer ---
function duplicateLayer(args) {
    try {
        var compName = args.compName || "";
        var layerIndex = args.layerIndex;
        var layerName = args.layerName || "";
        var newName = args.newName; // optional rename

        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; }
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }

        var layer = null;
        if (layerIndex !== undefined && layerIndex !== null) {
            if (layerIndex > 0 && layerIndex <= comp.numLayers) { layer = comp.layer(layerIndex); }
            else { throw new Error("Layer index out of bounds: " + layerIndex); }
        } else if (layerName) {
            for (var j = 1; j <= comp.numLayers; j++) {
                if (comp.layer(j).name === layerName) { layer = comp.layer(j); break; }
            }
        }
        if (!layer) { throw new Error("Layer not found: " + (layerName || "index " + layerIndex)); }

        var newLayer = layer.duplicate();
        if (newName) { newLayer.name = newName; }

        return JSON.stringify({
            status: "success",
            message: "Layer duplicated successfully",
            original: { name: layer.name, index: layer.index },
            duplicate: { name: newLayer.name, index: newLayer.index }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- deleteLayer ---
function deleteLayer(args) {
    try {
        var compName = args.compName || "";
        var layerIndex = args.layerIndex;
        var layerName = args.layerName || "";

        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; }
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }

        var layer = null;
        if (layerIndex !== undefined && layerIndex !== null) {
            if (layerIndex > 0 && layerIndex <= comp.numLayers) { layer = comp.layer(layerIndex); }
            else { throw new Error("Layer index out of bounds: " + layerIndex); }
        } else if (layerName) {
            for (var j = 1; j <= comp.numLayers; j++) {
                if (comp.layer(j).name === layerName) { layer = comp.layer(j); break; }
            }
        }
        if (!layer) { throw new Error("Layer not found: " + (layerName || "index " + layerIndex)); }

        var deletedName = layer.name;
        var deletedIndex = layer.index;
        layer.remove();

        return JSON.stringify({
            status: "success",
            message: "Layer deleted successfully",
            deleted: { name: deletedName, index: deletedIndex }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- setLayerMask: create or modify a mask on a layer ---
function setLayerMask(args) {
    try {
        var compName = args.compName || "";
        var layerIndex = args.layerIndex;
        var layerName = args.layerName || "";
        var maskIndex = args.maskIndex; // optional — if provided, modify existing mask
        var maskPath = args.maskPath; // array of [x, y] points defining the mask shape
        var maskRect = args.maskRect; // shorthand: {top, left, width, height} for rectangular masks
        var maskMode = args.maskMode || "add"; // "add", "subtract", "intersect", "none"
        var maskFeather = args.maskFeather; // optional [x, y] feather
        var maskOpacity = args.maskOpacity; // optional 0-100
        var maskExpansion = args.maskExpansion; // optional pixels
        var maskName = args.maskName; // optional rename

        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; }
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }

        var layer = null;
        if (layerIndex !== undefined && layerIndex !== null) {
            if (layerIndex > 0 && layerIndex <= comp.numLayers) { layer = comp.layer(layerIndex); }
            else { throw new Error("Layer index out of bounds: " + layerIndex); }
        } else if (layerName) {
            for (var j = 1; j <= comp.numLayers; j++) {
                if (comp.layer(j).name === layerName) { layer = comp.layer(j); break; }
            }
        }
        if (!layer) { throw new Error("Layer not found: " + (layerName || "index " + layerIndex)); }

        // Build the mask shape (supports maskRect, maskEllipse, or custom Bezier maskPath)
        var myShape = new Shape();
        var maskEllipse = args.maskEllipse; // optional: { center: [cx, cy], radius?: r, radiusX?: rx, radiusY?: ry }
        if (maskEllipse) {
            var cx = (maskEllipse.center && maskEllipse.center.length >= 2) ? parseFloat(maskEllipse.center[0]) : comp.width / 2;
            var cy = (maskEllipse.center && maskEllipse.center.length >= 2) ? parseFloat(maskEllipse.center[1]) : comp.height / 2;
            var rx = (maskEllipse.radiusX !== undefined) ? parseFloat(maskEllipse.radiusX) : (maskEllipse.radius !== undefined ? parseFloat(maskEllipse.radius) : comp.width / 4);
            var ry = (maskEllipse.radiusY !== undefined) ? parseFloat(maskEllipse.radiusY) : (maskEllipse.radius !== undefined ? parseFloat(maskEllipse.radius) : rx);
            var kx = 0.55228475 * rx;
            var ky = 0.55228475 * ry;
            myShape.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
            myShape.inTangents = [[-kx, 0], [0, -ky], [kx, 0], [0, ky]];
            myShape.outTangents = [[kx, 0], [0, ky], [-kx, 0], [0, -ky]];
            myShape.closed = true;
        } else if (maskRect) {
            // Rectangle shorthand
            var t = maskRect.top || 0;
            var l = maskRect.left || 0;
            var w = maskRect.width || comp.width;
            var h = maskRect.height || comp.height;
            myShape.vertices = [[l, t], [l + w, t], [l + w, t + h], [l, t + h]];
            myShape.closed = true;
        } else if (maskPath && maskPath.length >= 2) {
            var vertices = [];
            for (var p = 0; p < maskPath.length; p++) {
                vertices.push(maskPath[p]);
            }
            myShape.vertices = vertices;
            if (args.inTangents && args.inTangents.length === vertices.length) {
                myShape.inTangents = args.inTangents;
            }
            if (args.outTangents && args.outTangents.length === vertices.length) {
                myShape.outTangents = args.outTangents;
            }
            myShape.closed = (args.closed !== undefined) ? !!args.closed : true;
        } else {
            throw new Error("Must provide maskRect, maskEllipse, or maskPath with at least 2 points");
        }

        var changed = [];
        var mask;
        var masksGroup = layer.property("ADBE Mask Parade");

        if (maskIndex !== undefined && maskIndex !== null) {
            // Modify existing mask
            if (maskIndex > 0 && maskIndex <= masksGroup.numProperties) {
                mask = masksGroup.property(maskIndex);
            } else {
                throw new Error("Mask index out of bounds: " + maskIndex);
            }
            mask.property("ADBE Mask Shape").setValue(myShape);
            changed.push("maskPath");
        } else {
            // Create new mask
            mask = masksGroup.addProperty("ADBE Mask Atom");
            mask.property("ADBE Mask Shape").setValue(myShape);
            changed.push("newMask");
        }

        if (args.inverted !== undefined && args.inverted !== null) {
            mask.inverted = !!args.inverted;
            changed.push("inverted");
        }

        // Set mask mode
        var modes = {
            "none": MaskMode.NONE,
            "add": MaskMode.ADD,
            "subtract": MaskMode.SUBTRACT,
            "intersect": MaskMode.INTERSECT,
            "lighten": MaskMode.LIGHTEN,
            "darken": MaskMode.DARKEN,
            "difference": MaskMode.DIFFERENCE
        };
        if (modes[maskMode] !== undefined) {
            mask.maskMode = modes[maskMode];
            changed.push("maskMode");
        }

        if (maskFeather !== undefined && maskFeather !== null) {
            mask.property("Mask Feather").setValue(maskFeather);
            changed.push("maskFeather");
        }
        if (maskOpacity !== undefined && maskOpacity !== null) {
            mask.property("Mask Opacity").setValue(maskOpacity);
            changed.push("maskOpacity");
        }
        if (maskExpansion !== undefined && maskExpansion !== null) {
            mask.property("Mask Expansion").setValue(maskExpansion);
            changed.push("maskExpansion");
        }
        if (maskName) {
            mask.name = maskName;
            changed.push("maskName");
        }

        return JSON.stringify({
            status: "success",
            message: "Mask set successfully",
            layer: { name: layer.name, index: layer.index },
            mask: {
                name: mask.name,
                index: mask.propertyIndex,
                mode: maskMode,
                changedProperties: changed
            }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- createSolidLayer (from createSolidLayer.jsx) ---
function createSolidLayer(args) {
    try {
        var compName = args.compName || "";
        var color = args.color || [1, 1, 1]; 
        var name = args.name || "Solid Layer";
        var position = args.position || [960, 540]; 
        var size = args.size; 
        var startTime = args.startTime || 0;
        var duration = args.duration || 5; 
        var isAdjustment = args.isAdjustment || false; 
        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; } 
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }
        if (!size) { size = [comp.width, comp.height]; }
        var solidLayer;
        if (isAdjustment) {
            solidLayer = comp.layers.addSolid([0, 0, 0], name, size[0], size[1], 1);
            solidLayer.adjustmentLayer = true;
        } else {
            solidLayer = comp.layers.addSolid(color, name, size[0], size[1], 1);
        }
        solidLayer.property("Position").setValue(position);
        solidLayer.startTime = startTime;
        if (duration > 0) { solidLayer.outPoint = startTime + duration; }
        return JSON.stringify({
            status: "success", message: isAdjustment ? "Adjustment layer created successfully" : "Solid layer created successfully",
            layer: { name: solidLayer.name, index: solidLayer.index, type: isAdjustment ? "adjustment" : "solid", inPoint: solidLayer.inPoint, outPoint: solidLayer.outPoint, position: solidLayer.property("Position").value, isAdjustment: solidLayer.adjustmentLayer }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- setLayerProperties (modified to handle text properties) ---
function setLayerProperties(args) {
    try {
        var compName = args.compName || "";
        var layerName = args.layerName || "";
        var layerIndex = args.layerIndex; 
        
        // General Properties
        var position = args.position; 
        var scale = args.scale; 
        var rotation = args.rotation; 
        var opacity = args.opacity; 
        var startTime = args.startTime; 
        var duration = args.duration; 

        // Text Specific Properties
        var textContent = args.text; // New: text content
        var fontFamily = args.fontFamily; // New: font family
        var fontSize = args.fontSize; // New: font size
        var fillColor = args.fillColor; // New: font color
        
        // Find the composition (same logic as before)
        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; } 
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }
        
        // Find the layer (same logic as before)
        var layer = null;
        if (layerIndex !== undefined && layerIndex !== null) {
            if (layerIndex > 0 && layerIndex <= comp.numLayers) { layer = comp.layer(layerIndex); } 
            else { throw new Error("Layer index out of bounds: " + layerIndex); }
        } else if (layerName) {
            for (var j = 1; j <= comp.numLayers; j++) {
                if (comp.layer(j).name === layerName) { layer = comp.layer(j); break; }
            }
        }
        if (!layer) { throw new Error("Layer not found: " + (layerName || "index " + layerIndex)); }
        
        var changedProperties = [];
        var textDocumentChanged = false;
        var textProp = null;
        var textDocument = null;

        // --- Text Property Handling ---
        if (layer instanceof TextLayer && (textContent !== undefined || fontFamily !== undefined || fontSize !== undefined || fillColor !== undefined)) {
            var sourceTextProp = layer.property("Source Text");
            if (sourceTextProp && sourceTextProp.value) {
                var currentTextDocument = sourceTextProp.value; // Get the current value
                var updated = false;

                if (textContent !== undefined && textContent !== null && currentTextDocument.text !== textContent) {
                    currentTextDocument.text = textContent;
                    changedProperties.push("text");
                    updated = true;
                }
                if (fontFamily !== undefined && fontFamily !== null && currentTextDocument.font !== fontFamily) {
                    // Add basic validation/logging for font existence if needed
                    // try { app.fonts.findFont(fontFamily); } catch (e) { logToPanel("Warning: Font '"+fontFamily+"' might not be installed."); }
                    currentTextDocument.font = fontFamily;
                    changedProperties.push("fontFamily");
                    updated = true;
                }
                if (fontSize !== undefined && fontSize !== null && currentTextDocument.fontSize !== fontSize) {
                    currentTextDocument.fontSize = fontSize;
                    changedProperties.push("fontSize");
                    updated = true;
                }
                // Comparing colors needs care due to potential floating point inaccuracies if set via UI
                // Simple comparison for now
                if (fillColor !== undefined && fillColor !== null && 
                    (currentTextDocument.fillColor[0] !== fillColor[0] || 
                     currentTextDocument.fillColor[1] !== fillColor[1] || 
                     currentTextDocument.fillColor[2] !== fillColor[2])) {
                    currentTextDocument.fillColor = fillColor;
                    changedProperties.push("fillColor");
                    updated = true;
                }

                // Only set the value if something actually changed
                if (updated) {
                    try {
                        sourceTextProp.setValue(currentTextDocument);
                        logToPanel("Applied changes to Text Document for layer: " + layer.name);
                    } catch (e) {
                        logToPanel("ERROR applying Text Document changes: " + e.toString());
                        // Decide if we should throw or just log the error for text properties
                        // For now, just log, other properties might still succeed
                    }
                }
                 // Store the potentially updated document for the return value
                 textDocument = currentTextDocument; 

            } else {
                logToPanel("Warning: Could not access Source Text property for layer: " + layer.name);
            }
        }

        // --- Enabled/Visible ---
        var enabled = args.enabled;
        if (enabled !== undefined && enabled !== null) { layer.enabled = !!enabled; changedProperties.push("enabled"); }

        // --- Blend Mode ---
        var blendMode = args.blendMode;
        if (blendMode !== undefined && blendMode !== null) {
            var modes = {
                "normal": BlendingMode.NORMAL,
                "add": BlendingMode.ADD,
                "multiply": BlendingMode.MULTIPLY,
                "screen": BlendingMode.SCREEN,
                "overlay": BlendingMode.OVERLAY,
                "softLight": BlendingMode.SOFT_LIGHT,
                "hardLight": BlendingMode.HARD_LIGHT,
                "colorDodge": BlendingMode.COLOR_DODGE,
                "colorBurn": BlendingMode.COLOR_BURN,
                "darken": BlendingMode.DARKEN,
                "lighten": BlendingMode.LIGHTEN,
                "difference": BlendingMode.DIFFERENCE,
                "exclusion": BlendingMode.EXCLUSION,
                "hue": BlendingMode.HUE,
                "saturation": BlendingMode.SATURATION,
                "color": BlendingMode.COLOR,
                "luminosity": BlendingMode.LUMINOSITY
            };
            if (modes[blendMode] !== undefined) {
                layer.blendingMode = modes[blendMode];
                changedProperties.push("blendMode");
            }
        }

        // --- Track Matte ---
        var trackMatteType = args.trackMatteType;
        if (trackMatteType !== undefined && trackMatteType !== null) {
            // Values: "none", "alpha", "alphaInverted", "luma", "lumaInverted"
            var matteTypes = {
                "none": TrackMatteType.NO_TRACK_MATTE,
                "alpha": TrackMatteType.ALPHA,
                "alphaInverted": TrackMatteType.ALPHA_INVERTED,
                "luma": TrackMatteType.LUMA,
                "lumaInverted": TrackMatteType.LUMA_INVERTED
            };
            if (matteTypes[trackMatteType] !== undefined) {
                layer.trackMatteType = matteTypes[trackMatteType];
                changedProperties.push("trackMatteType");
            }
        }

        // --- General Property Handling ---
        var threeDLayer = args.threeDLayer;
        if (threeDLayer !== undefined && threeDLayer !== null) { layer.threeDLayer = !!threeDLayer; changedProperties.push("threeDLayer"); }
        if (position !== undefined && position !== null) {
            var posProp = layer.property("Position");
            if (posProp.numKeys > 0) { while (posProp.numKeys > 0) { posProp.removeKey(1); } }
            posProp.setValue(position);
            changedProperties.push("position");
        }
        if (scale !== undefined && scale !== null) { layer.property("Scale").setValue(scale); changedProperties.push("scale"); }
        if (rotation !== undefined && rotation !== null) {
            if (layer.threeDLayer) { 
                // For 3D layers, Z rotation is often what's intended by a single value
                layer.property("Z Rotation").setValue(rotation);
            } else { 
                layer.property("Rotation").setValue(rotation); 
            }
            changedProperties.push("rotation");
        }
        if (opacity !== undefined && opacity !== null) { layer.property("Opacity").setValue(opacity); changedProperties.push("opacity"); }
        if (startTime !== undefined && startTime !== null) { layer.startTime = startTime; changedProperties.push("startTime"); }
        if (duration !== undefined && duration !== null && duration > 0) {
            var actualStartTime = (startTime !== undefined && startTime !== null) ? startTime : layer.startTime;
            layer.outPoint = actualStartTime + duration;
            changedProperties.push("duration");
        }

        // Return success with updated layer details (including text if changed)
        var returnLayerInfo = {
            name: layer.name,
            index: layer.index,
            threeDLayer: layer.threeDLayer,
            position: layer.property("Position").value,
            scale: layer.property("Scale").value,
            rotation: layer.threeDLayer ? layer.property("Z Rotation").value : layer.property("Rotation").value, // Return appropriate rotation
            opacity: layer.property("Opacity").value,
            inPoint: layer.inPoint,
            outPoint: layer.outPoint,
            changedProperties: changedProperties
        };
        // Add text properties to the return object if it was a text layer
        if (layer instanceof TextLayer && textDocument) {
            returnLayerInfo.text = textDocument.text;
            returnLayerInfo.fontFamily = textDocument.font;
            returnLayerInfo.fontSize = textDocument.fontSize;
            returnLayerInfo.fillColor = textDocument.fillColor;
        }

        // *** ADDED LOGGING HERE ***
        logToPanel("Final check before return:");
        logToPanel("  Changed Properties: " + changedProperties.join(", "));
        logToPanel("  Return Layer Info Font: " + (returnLayerInfo.fontFamily || "N/A")); 
        logToPanel("  TextDocument Font: " + (textDocument ? textDocument.font : "N/A"));

        return JSON.stringify({
            status: "success", message: "Layer properties updated successfully",
            layer: returnLayerInfo
        }, null, 2);
    } catch (error) {
        // Error handling remains similar, but add more specific checks if needed
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- batchSetLayerProperties: apply properties to multiple layers in one call ---
function batchSetLayerProperties(args) {
    try {
        var compName = args.compName || "";
        var operations = args.operations; // Array of {layerIndex, threeDLayer, position, scale, rotation, opacity, ...}

        if (!operations || !operations.length) {
            throw new Error("No operations provided. Pass an array of {layerIndex, ...properties}");
        }

        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; }
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }

        var results = [];
        for (var o = 0; o < operations.length; o++) {
            var op = operations[o];
            var layer = null;
            if (op.layerIndex !== undefined && op.layerIndex !== null) {
                if (op.layerIndex > 0 && op.layerIndex <= comp.numLayers) { layer = comp.layer(op.layerIndex); }
                else { results.push({ layerIndex: op.layerIndex, status: "error", message: "Layer index out of bounds" }); continue; }
            } else if (op.layerName) {
                for (var j = 1; j <= comp.numLayers; j++) {
                    if (comp.layer(j).name === op.layerName) { layer = comp.layer(j); break; }
                }
            }
            if (!layer) { results.push({ layerIndex: op.layerIndex, layerName: op.layerName, status: "error", message: "Layer not found" }); continue; }

            var changed = [];
            if (op.threeDLayer !== undefined && op.threeDLayer !== null) { layer.threeDLayer = !!op.threeDLayer; changed.push("threeDLayer"); }
            if (op.position !== undefined && op.position !== null) {
                var posProp = layer.property("Position");
                if (posProp.numKeys > 0) {
                    while (posProp.numKeys > 0) { posProp.removeKey(1); }
                }
                posProp.setValue(op.position);
                changed.push("position");
            }
            if (op.scale !== undefined && op.scale !== null) { layer.property("Scale").setValue(op.scale); changed.push("scale"); }
            if (op.rotation !== undefined && op.rotation !== null) {
                if (layer.threeDLayer) { layer.property("Z Rotation").setValue(op.rotation); }
                else { layer.property("Rotation").setValue(op.rotation); }
                changed.push("rotation");
            }
            if (op.opacity !== undefined && op.opacity !== null) { layer.property("Opacity").setValue(op.opacity); changed.push("opacity"); }
            if (op.blendMode !== undefined && op.blendMode !== null) {
                var bModes = {"normal":BlendingMode.NORMAL,"add":BlendingMode.ADD,"multiply":BlendingMode.MULTIPLY,"screen":BlendingMode.SCREEN,"overlay":BlendingMode.OVERLAY,"softLight":BlendingMode.SOFT_LIGHT,"hardLight":BlendingMode.HARD_LIGHT,"darken":BlendingMode.DARKEN,"lighten":BlendingMode.LIGHTEN,"difference":BlendingMode.DIFFERENCE};
                if (bModes[op.blendMode] !== undefined) { layer.blendingMode = bModes[op.blendMode]; changed.push("blendMode"); }
            }
            if (op.startTime !== undefined && op.startTime !== null) { layer.startTime = op.startTime; changed.push("startTime"); }
            if (op.outPoint !== undefined && op.outPoint !== null) { layer.outPoint = op.outPoint; changed.push("outPoint"); }

            results.push({
                layerIndex: layer.index,
                name: layer.name,
                status: "success",
                threeDLayer: layer.threeDLayer,
                position: layer.property("Position").value,
                changedProperties: changed
            });
        }

        return JSON.stringify({ status: "success", results: results }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

/**
 * Sets a keyframe for a specific property on a layer.
 * Indices are 1-based for After Effects collections.
 * @param {number} compIndex - The index of the composition (1-based).
 * @param {number} layerIndex - The index of the layer within the composition (1-based).
 * @param {string} propertyName - The name of the property (e.g., "Position", "Scale", "Rotation", "Opacity").
 * @param {number} timeInSeconds - The time (in seconds) for the keyframe.
 * @param {any} value - The value for the keyframe (e.g., [x, y] for Position, [w, h] for Scale, angle for Rotation, percentage for Opacity).
 * @returns {string} JSON string indicating success or error.
 */
function setLayerKeyframe(compIndex, layerIndex, propertyName, timeInSeconds, value) {
    try {
        // Use 1-based indices as per After Effects API
        var comp = app.project.items[compIndex];
        if (!comp || !(comp instanceof CompItem)) {
            return JSON.stringify({ success: false, message: "Composition not found at index " + compIndex });
        }
        var layer = comp.layers[layerIndex];
        if (!layer) {
            return JSON.stringify({ success: false, message: "Layer not found at index " + layerIndex + " in composition '" + comp.name + "'"});
        }

        var transformGroup = layer.property("Transform");
        if (!transformGroup) {
             return JSON.stringify({ success: false, message: "Transform properties not found for layer '" + layer.name + "' (type: " + layer.matchName + ")." });
        }

        var property = transformGroup.property(propertyName);
        if (!property) {
            // Check other common property groups if not in Transform
             if (layer.property("Effects") && layer.property("Effects").property(propertyName)) {
                 property = layer.property("Effects").property(propertyName);
             } else if (layer.property("Text") && layer.property("Text").property(propertyName)) {
                 property = layer.property("Text").property(propertyName);
            } // Add more groups if needed (e.g., Masks, Shapes)

            if (!property) {
                 return JSON.stringify({ success: false, message: "Property '" + propertyName + "' not found on layer '" + layer.name + "'." });
            }
        }


        // Ensure the property can be keyframed
        if (!property.canVaryOverTime) {
             return JSON.stringify({ success: false, message: "Property '" + propertyName + "' cannot be keyframed." });
        }

        // Make sure the property is enabled for keyframing
        if (property.numKeys === 0 && !property.isTimeVarying) {
             property.setValueAtTime(comp.time, property.value); // Set initial keyframe if none exist
        }


        property.setValueAtTime(timeInSeconds, value);

        return JSON.stringify({ success: true, message: "Keyframe set for '" + propertyName + "' on layer '" + layer.name + "' at " + timeInSeconds + "s." });
    } catch (e) {
        return JSON.stringify({ success: false, message: "Error setting keyframe: " + e.toString() + " (Line: " + e.line + ")" });
    }
}


/**
 * Sets an expression for a specific property on a layer.
 * @param {number} compIndex - The index of the composition (1-based).
 * @param {number} layerIndex - The index of the layer within the composition (1-based).
 * @param {string} propertyName - The name of the property (e.g., "Position", "Scale", "Rotation", "Opacity").
 * @param {string} expressionString - The JavaScript expression string. Use "" to remove expression.
 * @returns {string} JSON string indicating success or error.
 */
function setLayerExpression(compIndex, layerIndex, propertyName, expressionString) {
    try {
         // Adjust indices to be 0-based for ExtendScript arrays
        var comp = app.project.items[compIndex];
         if (!comp || !(comp instanceof CompItem)) {
            return JSON.stringify({ success: false, message: "Composition not found at index " + compIndex });
        }
        var layer = comp.layers[layerIndex];
         if (!layer) {
            return JSON.stringify({ success: false, message: "Layer not found at index " + layerIndex + " in composition '" + comp.name + "'"});
        }

        var transformGroup = layer.property("Transform");
         if (!transformGroup) {
             // Allow expressions on non-transformable layers if property exists elsewhere
             // return JSON.stringify({ success: false, message: "Transform properties not found for layer '" + layer.name + "' (type: " + layer.matchName + ")." });
        }

        var property = transformGroup ? transformGroup.property(propertyName) : null;
         if (!property) {
            // Check other common property groups if not in Transform
             if (layer.property("Effects") && layer.property("Effects").property(propertyName)) {
                 property = layer.property("Effects").property(propertyName);
             } else if (layer.property("Text") && layer.property("Text").property(propertyName)) {
                 property = layer.property("Text").property(propertyName);
             }

            // Search inside individual effects for sub-properties
            if (!property && layer.property("Effects")) {
                var effects = layer.property("Effects");
                for (var ei = 1; ei <= effects.numProperties; ei++) {
                    var eff = effects.property(ei);
                    try {
                        var subProp = eff.property(propertyName);
                        if (subProp) { property = subProp; break; }
                    } catch (e2) {}
                }
            }

            if (!property) {
                 return JSON.stringify({ success: false, message: "Property '" + propertyName + "' not found on layer '" + layer.name + "'." });
            }
        }

        if (!property.canSetExpression) {
            return JSON.stringify({ success: false, message: "Property '" + propertyName + "' does not support expressions." });
        }

        property.expression = expressionString;

        var action = expressionString === "" ? "removed" : "set";
        return JSON.stringify({ success: true, message: "Expression " + action + " for '" + propertyName + "' on layer '" + layer.name + "'." });
    } catch (e) {
        return JSON.stringify({ success: false, message: "Error setting expression: " + e.toString() + " (Line: " + e.line + ")" });
    }
}

// --- applyEffect (from applyEffect.jsx) ---
function applyEffect(args) {
    try {
        // Extract parameters
        var compIndex = args.compIndex || 1; // Default to first comp
        var layerIndex = args.layerIndex || 1; // Default to first layer
        var effectName = args.effectName; // Name of the effect to apply
        var effectMatchName = args.effectMatchName; // After Effects internal name (more reliable)
        var effectCategory = args.effectCategory || ""; // Optional category for filtering
        var presetPath = args.presetPath; // Optional path to an effect preset
        var effectSettings = args.effectSettings || {}; // Optional effect parameters
        
        if (!effectName && !effectMatchName && !presetPath) {
            throw new Error("You must specify either effectName, effectMatchName, or presetPath");
        }
        
        // Find the composition by index
        var comp = app.project.item(compIndex);
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Composition not found at index " + compIndex);
        }
        
        // Find the layer by index
        var layer = comp.layer(layerIndex);
        if (!layer) {
            throw new Error("Layer not found at index " + layerIndex + " in composition '" + comp.name + "'");
        }
        
        var effectResult;
        
        // Apply preset if a path is provided
        if (presetPath) {
            var presetFile = new File(presetPath);
            if (!presetFile.exists) {
                throw new Error("Effect preset file not found: " + presetPath);
            }
            
            // Apply the preset to the layer
            layer.applyPreset(presetFile);
            effectResult = {
                type: "preset",
                name: presetPath.split('/').pop().split('\\').pop(),
                applied: true
            };
        }
        // Apply effect by match name (more reliable method)
        else if (effectMatchName) {
            var effect = layer.Effects.addProperty(effectMatchName);
            effectResult = {
                type: "effect",
                name: effect.name,
                matchName: effect.matchName,
                index: effect.propertyIndex
            };
            
            // Apply settings if provided
            applyEffectSettings(effect, effectSettings);
        }
        // Apply effect by display name
        else {
            // Get the effect from the Effect menu
            var effect = layer.Effects.addProperty(effectName);
            effectResult = {
                type: "effect",
                name: effect.name,
                matchName: effect.matchName,
                index: effect.propertyIndex
            };
            
            // Apply settings if provided
            applyEffectSettings(effect, effectSettings);
        }
        
        return JSON.stringify({
            status: "success",
            message: "Effect applied successfully",
            effect: effectResult,
            layer: {
                name: layer.name,
                index: layerIndex
            },
            composition: {
                name: comp.name,
                index: compIndex
            }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({
            status: "error",
            message: error.toString()
        }, null, 2);
    }
}

// Helper function to apply effect settings
function applyEffectSettings(effect, settings) {
    // Skip if no settings are provided
    if (!settings) return;
    var hasKeys = false;
    for (var k in settings) { if (settings.hasOwnProperty(k)) { hasKeys = true; break; } }
    if (!hasKeys) return;
    
    // Iterate through all provided settings
    for (var propName in settings) {
        if (settings.hasOwnProperty(propName)) {
            try {
                // Find the property in the effect
                var property = null;
                
                // Try direct property access first
                try {
                    property = effect.property(propName);
                } catch (e) {
                    // If direct access fails, search through all properties
                    for (var i = 1; i <= effect.numProperties; i++) {
                        var prop = effect.property(i);
                        if (prop.name === propName) {
                            property = prop;
                            break;
                        }
                    }
                }
                
                // Set the property value if found
                if (property && property.setValue) {
                    property.setValue(settings[propName]);
                }
            } catch (e) {
                // Log error but continue with other properties
                $.writeln("Error setting effect property '" + propName + "': " + e.toString());
            }
        }
    }
}

// --- applyEffectTemplate (from applyEffectTemplate.jsx) ---
function applyEffectTemplate(args) {
    try {
        // Extract parameters
        var compIndex = args.compIndex || 1; // Default to first comp
        var layerIndex = args.layerIndex || 1; // Default to first layer
        var templateName = args.templateName; // Name of the template to apply
        var customSettings = args.customSettings || {}; // Optional customizations
        
        if (!templateName) {
            throw new Error("You must specify a templateName");
        }
        
        // Find the composition by index
        var comp = app.project.item(compIndex);
        if (!comp || !(comp instanceof CompItem)) {
            throw new Error("Composition not found at index " + compIndex);
        }
        
        // Find the layer by index
        var layer = comp.layer(layerIndex);
        if (!layer) {
            throw new Error("Layer not found at index " + layerIndex + " in composition '" + comp.name + "'");
        }
        
        // Template definitions
        var templates = {
            // Blur effects
            "gaussian-blur": {
                effectMatchName: "ADBE Gaussian Blur 2",
                settings: {
                    "Blurriness": customSettings.blurriness || 20
                }
            },
            "directional-blur": {
                effectMatchName: "ADBE Directional Blur",
                settings: {
                    "Direction": customSettings.direction || 0,
                    "Blur Length": customSettings.length || 10
                }
            },
            
            // Color correction effects
            "color-balance": {
                effectMatchName: "ADBE Color Balance (HLS)",
                settings: {
                    "Hue": customSettings.hue || 0,
                    "Lightness": customSettings.lightness || 0,
                    "Saturation": customSettings.saturation || 0
                }
            },
            "brightness-contrast": {
                effectMatchName: "ADBE Brightness & Contrast 2",
                settings: {
                    "Brightness": customSettings.brightness || 0,
                    "Contrast": customSettings.contrast || 0,
                    "Use Legacy": false
                }
            },
            "curves": {
                effectMatchName: "ADBE CurvesCustom",
                // Curves are complex and would need special handling
            },
            
            // Stylistic effects
            "glow": {
                effectMatchName: "ADBE Glow",
                settings: {
                    "Glow Threshold": customSettings.threshold || 50,
                    "Glow Radius": customSettings.radius || 15,
                    "Glow Intensity": customSettings.intensity || 1
                }
            },
            "drop-shadow": {
                effectMatchName: "ADBE Drop Shadow",
                settings: {
                    "Shadow Color": customSettings.color || [0, 0, 0, 1],
                    "Opacity": customSettings.opacity || 50,
                    "Direction": customSettings.direction || 135,
                    "Distance": customSettings.distance || 10,
                    "Softness": customSettings.softness || 10
                }
            },
            
            // Common effect chains
            "cinematic-look": {
                effects: [
                    {
                        effectMatchName: "ADBE CurvesCustom",
                        settings: {}
                    },
                    {
                        effectMatchName: "ADBE Vibrance",
                        settings: {
                            "Vibrance": 15,
                            "Saturation": -5
                        }
                    }
                ]
            },
            "text-pop": {
                effects: [
                    {
                        effectMatchName: "ADBE Drop Shadow",
                        settings: {
                            "Shadow Color": [0, 0, 0, 1],
                            "Opacity": 75,
                            "Distance": 5,
                            "Softness": 10
                        }
                    },
                    {
                        effectMatchName: "ADBE Glow",
                        settings: {
                            "Glow Threshold": 50,
                            "Glow Radius": 10,
                            "Glow Intensity": 1.5
                        }
                    }
                ]
            }
        };
        
        // Check if the requested template exists
        var template = templates[templateName];
        if (!template) {
            var availableTemplates = Object.keys(templates).join(", ");
            throw new Error("Template '" + templateName + "' not found. Available templates: " + availableTemplates);
        }
        
        var appliedEffects = [];
        
        // Apply single effect or multiple effects based on template structure
        if (template.effectMatchName) {
            // Single effect template
            var effect = layer.Effects.addProperty(template.effectMatchName);
            
            // Apply settings
            for (var propName in template.settings) {
                try {
                    var property = effect.property(propName);
                    if (property) {
                        property.setValue(template.settings[propName]);
                    }
                } catch (e) {
                    $.writeln("Warning: Could not set " + propName + " on effect " + effect.name + ": " + e);
                }
            }
            
            appliedEffects.push({
                name: effect.name,
                matchName: effect.matchName
            });
        } else if (template.effects) {
            // Multiple effects template
            for (var i = 0; i < template.effects.length; i++) {
                var effectData = template.effects[i];
                var effect = layer.Effects.addProperty(effectData.effectMatchName);
                
                // Apply settings
                for (var propName in effectData.settings) {
                    try {
                        var property = effect.property(propName);
                        if (property) {
                            property.setValue(effectData.settings[propName]);
                        }
                    } catch (e) {
                        $.writeln("Warning: Could not set " + propName + " on effect " + effect.name + ": " + e);
                    }
                }
                
                appliedEffects.push({
                    name: effect.name,
                    matchName: effect.matchName
                });
            }
        }
        
        return JSON.stringify({
            status: "success",
            message: "Effect template '" + templateName + "' applied successfully",
            appliedEffects: appliedEffects,
            layer: {
                name: layer.name,
                index: layerIndex
            },
            composition: {
                name: comp.name,
                index: compIndex
            }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({
            status: "error",
            message: error.toString()
        }, null, 2);
    }
}

// --- End of Function Definitions ---

// --- Bridge test function to verify communication and effects application ---
function bridgeTestEffects(args) {
    try {
        var compIndex = (args && args.compIndex) ? args.compIndex : 1;
        var layerIndex = (args && args.layerIndex) ? args.layerIndex : 1;

        // Apply a light Gaussian Blur
        var blurRes = JSON.parse(applyEffect({
            compIndex: compIndex,
            layerIndex: layerIndex,
            effectMatchName: "ADBE Gaussian Blur 2",
            effectSettings: { "Blurriness": 5 }
        }));

        // Apply a simple drop shadow via template
        var shadowRes = JSON.parse(applyEffectTemplate({
            compIndex: compIndex,
            layerIndex: layerIndex,
            templateName: "drop-shadow"
        }));

        return JSON.stringify({
            status: "success",
            message: "Bridge test effects applied.",
            results: [blurRes, shadowRes]
        }, null, 2);
    } catch (e) {
        return JSON.stringify({ status: "error", message: e.toString() }, null, 2);
    }
}

// JSON polyfill for ExtendScript (when JSON is undefined)
if (typeof JSON === "undefined") {
    JSON = {};
}
if (typeof JSON.parse !== "function") {
    JSON.parse = function (text) {
        // Safe-ish fallback for trusted input (our own command file)
        return eval("(" + text + ")");
    };
}
if (typeof JSON.stringify !== "function") {
    (function () {
        function esc(str) {
            return (str + "")
                .replace(/\\/g, "\\\\")
                .replace(/"/g, '\\"')
                .replace(/\n/g, "\\n")
                .replace(/\r/g, "\\r")
                .replace(/\t/g, "\\t");
        }
        function toJSON(val) {
            if (val === null) return "null";
            var t = typeof val;
            if (t === "number" || t === "boolean") return String(val);
            if (t === "string") return '"' + esc(val) + '"';
            if (val instanceof Array) {
                var a = [];
                for (var i = 0; i < val.length; i++) a.push(toJSON(val[i]));
                return "[" + a.join(",") + "]";
            }
            if (t === "object") {
                var props = [];
                for (var k in val) {
                    if (val.hasOwnProperty(k) && typeof val[k] !== "function" && typeof val[k] !== "undefined") {
                        props.push('"' + esc(k) + '":' + toJSON(val[k]));
                    }
                }
                return "{" + props.join(",") + "}";
            }
            return "null";
        }
        JSON.stringify = function (value, _replacer, _space) {
            return toJSON(value);
        };
    })();
}

// ES3 polyfill for Date.prototype.toISOString (missing in AE ExtendScript)
if (typeof Date.prototype.toISOString !== "function") {
    Date.prototype.toISOString = function () {
        function pad(n) { return n < 10 ? "0" + n : String(n); }
        function padMs(n) {
            if (n < 10) return "00" + n;
            if (n < 100) return "0" + n;
            return String(n);
        }
        return this.getUTCFullYear() + "-" +
            pad(this.getUTCMonth() + 1) + "-" +
            pad(this.getUTCDate()) + "T" +
            pad(this.getUTCHours()) + ":" +
            pad(this.getUTCMinutes()) + ":" +
            pad(this.getUTCSeconds()) + "." +
            padMs(this.getUTCMilliseconds()) + "Z";
    };
}

// Detect AE version (AE 2025 = version 25.x, AE 2026 = version 26.x)
var aeVersion = parseFloat(app.version);
var isAE2025OrLater = aeVersion >= 25.0;

// Always create a floating palette window for AE 2025+
var panel = new Window("palette", "MCP Bridge Auto", undefined);
panel.orientation = "column";
panel.alignChildren = ["fill", "top"];
panel.spacing = 10;
panel.margins = 16;

// Status display
var statusText = panel.add("statictext", undefined, "Waiting for commands...");
statusText.alignment = ["fill", "top"];

// Add log area
var logPanel = panel.add("panel", undefined, "Command Log");
logPanel.orientation = "column";
logPanel.alignChildren = ["fill", "fill"];
var logText = logPanel.add("edittext", undefined, "", {multiline: true, readonly: true});
logText.preferredSize.height = 200;

// AE 2025 warning
if (isAE2025OrLater) {
    var warning = panel.add("statictext", undefined, "AE 2025+: Dockable panels are not supported. Floating window only.");
    warning.graphics.foregroundColor = warning.graphics.newPen(warning.graphics.PenType.SOLID_COLOR, [1,0.3,0,1], 1);
}

// Auto-run checkbox
var autoRunCheckbox = panel.add("checkbox", undefined, "Auto-run commands");
autoRunCheckbox.value = true;

// Check interval (ms)
var checkInterval = 2000;
var isChecking = false;

// Bridge folder path - use Documents folder for reliable access
function getBridgeFolderPath() {
    var userFolder = Folder.myDocuments;
    var bridgeFolder = new Folder(userFolder.fsName + "/ae-mcp-bridge");
    if (!bridgeFolder.exists) {
        bridgeFolder.create();
    }
    return bridgeFolder.fsName;
}

// Command file path - use Documents folder for reliable access
function getCommandFilePath() {
    return getBridgeFolderPath() + "/ae_command.json";
}

// Result file path - use Documents folder for reliable access
function getResultFilePath() {
    return getBridgeFolderPath() + "/ae_mcp_result.json";
}

// Helper: resolve composition by compIndex, compName, or activeItem
function resolveComposition(args) {
    var comp = null;
    if (args && args.compIndex !== undefined && args.compIndex !== null) {
        var idxItem = app.project.item(args.compIndex);
        if (idxItem && idxItem instanceof CompItem) {
            comp = idxItem;
        } else {
            throw new Error("Composition not found at index " + args.compIndex);
        }
    } else if (args && args.compName) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === args.compName) {
                comp = item;
                break;
            }
        }
        if (!comp) {
            throw new Error("No composition found with name '" + args.compName + "'");
        }
    } else if (app.project.activeItem instanceof CompItem) {
        comp = app.project.activeItem;
    } else {
        throw new Error("No active composition and no compIndex/compName provided");
    }
    return comp;
}

// Helper: human-readable PropertyValueType name
function getPropertyValueTypeName(valType) {
    if (valType === PropertyValueType.NO_VALUE) return "NO_VALUE";
    if (valType === PropertyValueType.ThreeD_SPATIAL) return "ThreeD_SPATIAL";
    if (valType === PropertyValueType.ThreeD) return "ThreeD";
    if (valType === PropertyValueType.TwoD_SPATIAL) return "TwoD_SPATIAL";
    if (valType === PropertyValueType.TwoD) return "TwoD";
    if (valType === PropertyValueType.OneD) return "OneD";
    if (valType === PropertyValueType.COLOR) return "COLOR";
    if (valType === PropertyValueType.CUSTOM_VALUE) return "CUSTOM_VALUE";
    if (valType === PropertyValueType.MARKER) return "MARKER";
    if (valType === PropertyValueType.LAYER_INDEX) return "LAYER_INDEX";
    if (valType === PropertyValueType.MASK_INDEX) return "MASK_INDEX";
    if (valType === PropertyValueType.SHAPE) return "SHAPE";
    if (valType === PropertyValueType.TEXT_DOCUMENT) return "TEXT_DOCUMENT";
    return "UNKNOWN(" + String(valType) + ")";
}

// Helper: serialize a property value safely for JSON
function serializePropValue(val, valType) {
    if (val === undefined || val === null) return null;
    if (valType === PropertyValueType.SHAPE) {
        return {
            vertices: val.vertices,
            closed: val.closed
        };
    }
    if (valType === PropertyValueType.TEXT_DOCUMENT) {
        return {
            text: val.text,
            font: val.font,
            fontSize: val.fontSize
        };
    }
    if (valType === PropertyValueType.MARKER) {
        return {
            comment: val.comment,
            duration: val.duration
        };
    }
    return val;
}

// Helper: recursively collect parameters from an effect group
function collectEffectParameters(group, groupPrefix, opts, outList, state) {
    for (var j = 1; j <= group.numProperties; j++) {
        if (opts.maxParameters > 0 && outList.length >= opts.maxParameters) {
            state.truncated = true;
            return;
        }

        var prop = group.property(j);

        // Skip internal Compositing Options unless explicitly requested
        if (prop.matchName === "ADBE Effect Built In Params" && !opts.includeCompositingOptions) {
            continue;
        }

        if (prop.propertyType === PropertyType.INDEXED_GROUP || prop.propertyType === PropertyType.NAMED_GROUP) {
            var nextPrefix = groupPrefix ? (groupPrefix + " > " + prop.name) : prop.name;
            collectEffectParameters(prop, nextPrefix, opts, outList, state);
            continue;
        }

        // Fast-path name/matchName filter BEFORE querying propertyValueType or value
        if (opts.nameFilterLower) {
            var pNameLower = String(prop.name).toLowerCase();
            var pMatchLower = String(prop.matchName).toLowerCase();
            if (pNameLower.indexOf(opts.nameFilterLower) === -1 && pMatchLower.indexOf(opts.nameFilterLower) === -1) {
                continue;
            }
        }

        var valType = prop.propertyValueType;
        if (valType === PropertyValueType.NO_VALUE && !opts.includeNoValue) {
            continue;
        }

        if (opts.onlyModified && !prop.isModified) {
            continue;
        }

        var paramInfo = {
            name: prop.name,
            matchName: prop.matchName,
            propertyIndex: prop.propertyIndex,
            valueType: getPropertyValueTypeName(valType),
            isModified: prop.isModified,
            numKeys: prop.numKeys
        };

        if (groupPrefix) {
            paramInfo.group = groupPrefix;
        }

        if (prop.expressionEnabled) {
            paramInfo.expression = prop.expression;
        }

        if (valType === PropertyValueType.CUSTOM_VALUE) {
            paramInfo.value = "[CUSTOM_VALUE - not readable via ExtendScript]";
        } else if (valType === PropertyValueType.NO_VALUE) {
            paramInfo.value = null;
        } else if (!opts.skipValues) {
            try {
                var rawVal = (opts.timeInSeconds !== undefined && opts.timeInSeconds !== null)
                    ? prop.valueAtTime(opts.timeInSeconds, false)
                    : prop.value;
                paramInfo.value = serializePropValue(rawVal, valType);
            } catch (valErr) {
                paramInfo.value = "[Unreadable: " + valErr.toString() + "]";
            }

            if (opts.includeKeyframes && prop.numKeys > 0) {
                var maxKeys = 50;
                var keyCount = Math.min(prop.numKeys, maxKeys);
                var keyframes = [];
                for (var k = 1; k <= keyCount; k++) {
                    try {
                        keyframes.push({
                            time: prop.keyTime(k),
                            value: serializePropValue(prop.keyValue(k), valType)
                        });
                    } catch (kErr) {
                        keyframes.push({
                            time: prop.keyTime(k),
                            value: "[Unreadable: " + kErr.toString() + "]"
                        });
                    }
                }
                paramInfo.keyframes = keyframes;
                if (prop.numKeys > maxKeys) {
                    paramInfo.keyframesTruncated = true;
                }
            }
        }

        outList.push(paramInfo);
    }
}

// --- getLayerEffects: inspect applied effects and their parameters on a layer ---
function getLayerEffects(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);

        var layer = null;
        if (args.layerIndex !== undefined && args.layerIndex !== null) {
            if (args.layerIndex > 0 && args.layerIndex <= comp.numLayers) {
                layer = comp.layer(args.layerIndex);
            } else {
                throw new Error("Layer index out of bounds: " + args.layerIndex);
            }
        } else if (args.layerName) {
            for (var i = 1; i <= comp.numLayers; i++) {
                if (comp.layer(i).name === args.layerName) {
                    layer = comp.layer(i);
                    break;
                }
            }
            if (!layer) {
                throw new Error("Layer not found: " + args.layerName);
            }
        } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
            layer = comp.selectedLayers[0];
        } else {
            throw new Error("No layerIndex/layerName provided and no layer is selected in '" + comp.name + "'");
        }

        var effectsGroup = layer.property("ADBE Effect Parade");
        var effectsList = [];

        var opts = {
            timeInSeconds: args.timeInSeconds,
            onlyModified: !!args.onlyModified,
            includeKeyframes: (args.includeKeyframes === undefined) ? true : !!args.includeKeyframes,
            includeNoValue: !!args.includeNoValue,
            includeCompositingOptions: !!args.includeCompositingOptions,
            nameFilterLower: args.nameFilter ? String(args.nameFilter).toLowerCase() : "",
            maxParameters: (args.maxParameters !== undefined && args.maxParameters !== null) ? parseInt(args.maxParameters, 10) : 200,
            skipValues: !!args.skipValues
        };

        if (effectsGroup && effectsGroup.numProperties > 0) {
            var startIdx = 1;
            var endIdx = effectsGroup.numProperties;
            if (args.effectIndex !== undefined && args.effectIndex !== null) {
                startIdx = parseInt(args.effectIndex, 10);
                endIdx = startIdx;
                if (startIdx < 1 || startIdx > effectsGroup.numProperties) {
                    throw new Error("Effect index out of bounds: " + startIdx);
                }
            }

            for (var e = startIdx; e <= endIdx; e++) {
                var fx = effectsGroup.property(e);
                var params = [];
                var state = { truncated: false };
                collectEffectParameters(fx, "", opts, params, state);
                var fxEntry = {
                    index: e,
                    name: fx.name,
                    matchName: fx.matchName,
                    enabled: fx.enabled,
                    totalRawProperties: fx.numProperties,
                    parameterCount: params.length,
                    parameters: params
                };
                if (state.truncated) {
                    fxEntry.parametersTruncated = true;
                }
                effectsList.push(fxEntry);
            }
        }

        return JSON.stringify({
            status: "success",
            composition: {
                name: comp.name,
                time: comp.time
            },
            layer: {
                index: layer.index,
                name: layer.name,
                supportsEffects: !!effectsGroup
            },
            effectCount: effectsGroup ? effectsGroup.numProperties : 0,
            effects: effectsList
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- createNullObject: create a null object layer in a composition ---
function createNullObject(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var duration = (args.duration !== undefined && args.duration !== null) ? parseFloat(args.duration) : comp.duration;
        var nullLayer = comp.layers.addNull(duration);
        if (args.name) {
            nullLayer.name = args.name;
        }
        if (args.threeDLayer !== undefined && args.threeDLayer !== null) {
            nullLayer.threeDLayer = !!args.threeDLayer;
        }
        if (args.position !== undefined && args.position !== null) {
            nullLayer.property("Position").setValue(args.position);
        }
        if (args.startTime !== undefined && args.startTime !== null) {
            nullLayer.startTime = parseFloat(args.startTime);
        }
        return JSON.stringify({
            status: "success",
            message: "Null object created successfully",
            layer: {
                name: nullLayer.name,
                index: nullLayer.index,
                threeDLayer: nullLayer.threeDLayer,
                position: nullLayer.property("Position").value,
                inPoint: nullLayer.inPoint,
                outPoint: nullLayer.outPoint
            }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// Helper: find a parameter inside an effect by propertyIndex (number), matchName, or display name
function findEffectParameter(fx, key) {
    if (typeof key === "number" || /^\d+$/.test(String(key))) {
        var idx = parseInt(key, 10);
        if (idx >= 1 && idx <= fx.numProperties) {
            return fx.property(idx);
        }
    }
    try {
        var direct = fx.property(key);
        if (direct) return direct;
    } catch (e) {}

    var keyStr = String(key);
    for (var i = 1; i <= fx.numProperties; i++) {
        var p = fx.property(i);
        if (p.matchName === keyStr || p.name === keyStr) {
            return p;
        }
    }
    return null;
}

// --- setEffectProperties: modify values and/or expressions on an existing effect ---
function setEffectProperties(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);

        var layer = null;
        if (args.layerIndex !== undefined && args.layerIndex !== null) {
            layer = comp.layer(args.layerIndex);
        } else if (args.layerName) {
            for (var i = 1; i <= comp.numLayers; i++) {
                if (comp.layer(i).name === args.layerName) { layer = comp.layer(i); break; }
            }
        }
        if (!layer) {
            throw new Error("Layer not found: " + (args.layerName || ("index " + args.layerIndex)));
        }

        var effectsGroup = layer.property("ADBE Effect Parade");
        if (!effectsGroup || effectsGroup.numProperties === 0) {
            throw new Error("No effects found on layer '" + layer.name + "'");
        }

        var fx = null;
        if (args.effectIndex !== undefined && args.effectIndex !== null) {
            fx = effectsGroup.property(parseInt(args.effectIndex, 10));
        } else if (args.effectName) {
            fx = effectsGroup.property(args.effectName);
        } else {
            fx = effectsGroup.property(1);
        }
        if (!fx) {
            throw new Error("Effect not found on layer '" + layer.name + "'");
        }

        var updated = [];
        var errors = [];

        if (args.enabled !== undefined && args.enabled !== null) {
            fx.enabled = !!args.enabled;
            updated.push({ parameter: "enabled", value: fx.enabled });
        }

        if (args.properties) {
            for (var key in args.properties) {
                if (!args.properties.hasOwnProperty(key)) continue;
                var val = args.properties[key];
                var prop = findEffectParameter(fx, key);
                if (!prop) {
                    errors.push({ parameter: key, error: "Parameter not found" });
                    continue;
                }
                try {
                    prop.setValue(val);
                    updated.push({ parameter: prop.name, propertyIndex: prop.propertyIndex, matchName: prop.matchName, value: prop.value });
                } catch (setErr) {
                    errors.push({ parameter: key, resolvedName: prop.name, error: setErr.toString() });
                }
            }
        }

        if (args.expressions) {
            for (var eKey in args.expressions) {
                if (!args.expressions.hasOwnProperty(eKey)) continue;
                var exprStr = args.expressions[eKey];
                var eProp = findEffectParameter(fx, eKey);
                if (!eProp) {
                    errors.push({ parameter: eKey, error: "Parameter not found for expression" });
                    continue;
                }
                try {
                    eProp.expression = exprStr;
                    updated.push({ parameter: eProp.name, propertyIndex: eProp.propertyIndex, matchName: eProp.matchName, expression: exprStr });
                } catch (exprErr) {
                    errors.push({ parameter: eKey, resolvedName: eProp.name, error: exprErr.toString() });
                }
            }
        }

        return JSON.stringify({
            status: errors.length > 0 && updated.length === 0 ? "error" : "success",
            layer: { name: layer.name, index: layer.index },
            effect: { name: fx.name, matchName: fx.matchName, index: fx.propertyIndex },
            updated: updated,
            errors: errors
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- removeEffect: remove an effect from a layer ---
function removeEffect(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var layer = args.layerIndex ? comp.layer(args.layerIndex) : null;
        if (!layer && args.layerName) {
            for (var i = 1; i <= comp.numLayers; i++) {
                if (comp.layer(i).name === args.layerName) { layer = comp.layer(i); break; }
            }
        }
        if (!layer) throw new Error("Layer not found");
        var effectsGroup = layer.property("ADBE Effect Parade");
        var fx = args.effectIndex ? effectsGroup.property(parseInt(args.effectIndex, 10)) : effectsGroup.property(args.effectName);
        if (!fx) throw new Error("Effect not found");
        var removedName = fx.name;
        fx.remove();
        return JSON.stringify({ status: "success", removedEffect: removedName, layer: layer.name }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// Helper: resolve a layer by layerIndex, layerName, or selected layer
function resolveLayer(comp, args) {
    var layer = null;
    if (args.layerIndex !== undefined && args.layerIndex !== null) {
        if (args.layerIndex > 0 && args.layerIndex <= comp.numLayers) {
            layer = comp.layer(args.layerIndex);
        } else {
            throw new Error("Layer index out of bounds: " + args.layerIndex);
        }
    } else if (args.layerName) {
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name === args.layerName) {
                layer = comp.layer(i);
                break;
            }
        }
        if (!layer) {
            throw new Error("Layer not found: " + args.layerName);
        }
    } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
        layer = comp.selectedLayers[0];
    } else {
        throw new Error("No layerIndex/layerName provided and no layer is selected in '" + comp.name + "'");
    }
    return layer;
}

// Helper: resolve any property on a layer via propertyPath, effect + propertyName, or common groups
function resolveLayerProperty(layer, args) {
    // 1. Explicit arbitrary path from layer root (array of names, matchNames, or 1-based indices)
    if (args.propertyPath && args.propertyPath.length > 0) {
        var current = layer;
        for (var i = 0; i < args.propertyPath.length; i++) {
            var seg = args.propertyPath[i];
            var next = null;
            if (typeof seg === "number" || /^\d+$/.test(String(seg))) {
                next = current.property(parseInt(seg, 10));
            } else {
                try { next = current.property(seg); } catch (e1) {}
                if (!next && current.numProperties) {
                    for (var c = 1; c <= current.numProperties; c++) {
                        var child = current.property(c);
                        if (child.matchName === seg || child.name === seg) {
                            next = child;
                            break;
                        }
                    }
                }
            }
            if (!next) {
                throw new Error("Property segment '" + seg + "' not found at step " + i + " of propertyPath");
            }
            current = next;
        }
        return current;
    }

    // 2. Effect-targeted lookup (effectIndex or effectName + propertyName)
    if (args.effectIndex !== undefined || args.effectName) {
        var fxGroup = layer.property("ADBE Effect Parade");
        if (!fxGroup || fxGroup.numProperties === 0) {
            throw new Error("No effects found on layer '" + layer.name + "'");
        }
        var fx = (args.effectIndex !== undefined && args.effectIndex !== null)
            ? fxGroup.property(parseInt(args.effectIndex, 10))
            : fxGroup.property(args.effectName);
        if (!fx) {
            throw new Error("Effect not found: " + (args.effectName || ("index " + args.effectIndex)));
        }
        var fxProp = findEffectParameter(fx, args.propertyName);
        if (!fxProp) {
            throw new Error("Effect parameter '" + args.propertyName + "' not found in '" + fx.name + "'");
        }
        return fxProp;
    }

    // 3. Direct / Transform / common property groups lookup by propertyName
    var propName = args.propertyName;
    if (!propName) {
        throw new Error("Must provide propertyPath or propertyName");
    }

    var groupsToTry = [
        "ADBE Transform Group",
        "ADBE Camera Options Group",
        "ADBE Light Options Group",
        "ADBE Text Properties",
        "ADBE Audio Group",
        "ADBE Material Options Group"
    ];

    for (var g = 0; g < groupsToTry.length; g++) {
        try {
            var grp = layer.property(groupsToTry[g]);
            if (grp) {
                var p = grp.property(propName);
                if (p) return p;
            }
        } catch (e2) {}
    }

    try {
        var direct = layer.property(propName);
        if (direct) return direct;
    } catch (e3) {}

    // Fallback: search inside effects
    var effects = layer.property("ADBE Effect Parade");
    if (effects) {
        for (var ei = 1; ei <= effects.numProperties; ei++) {
            var found = findEffectParameter(effects.property(ei), propName);
            if (found) return found;
        }
    }

    throw new Error("Property '" + propName + "' not found on layer '" + layer.name + "'");
}

function interpolationTypeToString(t) {
    if (t === KeyframeInterpolationType.LINEAR) return "linear";
    if (t === KeyframeInterpolationType.BEZIER) return "bezier";
    if (t === KeyframeInterpolationType.HOLD) return "hold";
    return String(t);
}

function parseInterpolationType(str) {
    if (!str) return null;
    var s = String(str).toLowerCase();
    if (s === "linear") return KeyframeInterpolationType.LINEAR;
    if (s === "bezier") return KeyframeInterpolationType.BEZIER;
    if (s === "hold") return KeyframeInterpolationType.HOLD;
    throw new Error("Invalid interpolation type '" + str + "'. Use 'linear', 'bezier', or 'hold'.");
}

function clampInfluence(val) {
    var n = parseFloat(val);
    if (isNaN(n)) return 33.33;
    if (n < 0.1) return 0.1;
    if (n > 100) return 100;
    return n;
}

function buildEaseArray(easeSpec, dimCount, fallbackEaseArray) {
    var out = [];
    if (easeSpec instanceof Array) {
        for (var i = 0; i < dimCount; i++) {
            var item = easeSpec[Math.min(i, easeSpec.length - 1)];
            var spd = (item && item.speed !== undefined && item.speed !== null) ? parseFloat(item.speed) : fallbackEaseArray[i].speed;
            var inf = (item && item.influence !== undefined && item.influence !== null) ? clampInfluence(item.influence) : fallbackEaseArray[i].influence;
            out.push(new KeyframeEase(spd, inf));
        }
    } else if (easeSpec && typeof easeSpec === "object") {
        for (var j = 0; j < dimCount; j++) {
            var s = (easeSpec.speed !== undefined && easeSpec.speed !== null) ? parseFloat(easeSpec.speed) : fallbackEaseArray[j].speed;
            var infl = (easeSpec.influence !== undefined && easeSpec.influence !== null) ? clampInfluence(easeSpec.influence) : fallbackEaseArray[j].influence;
            out.push(new KeyframeEase(s, infl));
        }
    } else {
        return fallbackEaseArray;
    }
    return out;
}

function isSpatialProperty(prop) {
    var vt = prop.propertyValueType;
    return vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD_SPATIAL;
}

function readKeyframeCurveInfo(prop, k) {
    var inEaseRaw = prop.keyInTemporalEase(k);
    var outEaseRaw = prop.keyOutTemporalEase(k);
    var inEase = [];
    var outEase = [];
    for (var i = 0; i < inEaseRaw.length; i++) {
        inEase.push({ speed: inEaseRaw[i].speed, influence: inEaseRaw[i].influence });
    }
    for (var j = 0; j < outEaseRaw.length; j++) {
        outEase.push({ speed: outEaseRaw[j].speed, influence: outEaseRaw[j].influence });
    }

    var info = {
        keyIndex: k,
        time: prop.keyTime(k),
        value: serializePropValue(prop.keyValue(k), prop.propertyValueType),
        inType: interpolationTypeToString(prop.keyInInterpolationType(k)),
        outType: interpolationTypeToString(prop.keyOutInterpolationType(k)),
        inEase: inEase,
        outEase: outEase,
        temporalAutoBezier: prop.keyTemporalAutoBezier(k),
        temporalContinuous: prop.keyTemporalContinuous(k)
    };

    if (isSpatialProperty(prop)) {
        info.inSpatialTangent = prop.keyInSpatialTangent(k);
        info.outSpatialTangent = prop.keyOutSpatialTangent(k);
        info.spatialAutoBezier = prop.keySpatialAutoBezier(k);
        info.spatialContinuous = prop.keySpatialContinuous(k);
        info.roving = prop.keyRoving(k);
    }

    return info;
}

// Helper: apply a CSS/Flow-style cubic-bezier [x1, y1, x2, y2] to segment from keyIndex k to k+1
function applyCubicBezierSegment(prop, k, bezier) {
    if (k < 1 || k >= prop.numKeys) {
        throw new Error("cubicBezier requires keyIndex k with a following keyframe k+1 (got k=" + k + ", numKeys=" + prop.numKeys + ")");
    }
    if (!(bezier instanceof Array) || bezier.length !== 4) {
        throw new Error("cubicBezier must be a 4-number array [x1, y1, x2, y2]");
    }
    var x1 = parseFloat(bezier[0]);
    var y1 = parseFloat(bezier[1]);
    var x2 = parseFloat(bezier[2]);
    var y2 = parseFloat(bezier[3]);

    var t1 = prop.keyTime(k);
    var t2 = prop.keyTime(k + 1);
    var dt = t2 - t1;
    if (dt <= 0) {
        throw new Error("Keyframes " + k + " and " + (k + 1) + " have non-positive time delta");
    }

    var v1 = prop.keyValue(k);
    var v2 = prop.keyValue(k + 1);
    var dimCount = prop.keyOutTemporalEase(k).length;

    // Compute average speed per temporal-ease dimension
    var avgSpeeds = [];
    if (isSpatialProperty(prop)) {
        // Spatial properties have a single 1D speed dimension (Euclidean distance / dt)
        var sumSq = 0;
        for (var d = 0; d < v1.length; d++) {
            var diff = v2[d] - v1[d];
            sumSq += diff * diff;
        }
        avgSpeeds.push(Math.sqrt(sumSq) / dt);
    } else if (v1 instanceof Array) {
        for (var a = 0; a < dimCount; a++) {
            avgSpeeds.push((v2[a] - v1[a]) / dt);
        }
    } else {
        avgSpeeds.push((v2 - v1) / dt);
    }

    var outInf = clampInfluence(x1 * 100);
    var inInf = clampInfluence((1 - x2) * 100);

    var outEaseArr = [];
    var inEaseArr = [];
    for (var i = 0; i < dimCount; i++) {
        var avg = avgSpeeds[i];
        var outSpeed = (x1 > 0.0001) ? ((y1 / x1) * avg) : 0;
        var inSpeed = ((1 - x2) > 0.0001) ? (((1 - y2) / (1 - x2)) * avg) : 0;
        outEaseArr.push(new KeyframeEase(outSpeed, outInf));
        inEaseArr.push(new KeyframeEase(inSpeed, inInf));
    }

    // Preserve existing incoming type on k and outgoing type on k+1
    var kInType = prop.keyInInterpolationType(k);
    var nextOutType = prop.keyOutInterpolationType(k + 1);
    prop.setInterpolationTypeAtKey(k, kInType, KeyframeInterpolationType.BEZIER);
    prop.setInterpolationTypeAtKey(k + 1, KeyframeInterpolationType.BEZIER, nextOutType);

    prop.setTemporalEaseAtKey(k, prop.keyInTemporalEase(k), outEaseArr);
    prop.setTemporalEaseAtKey(k + 1, inEaseArr, prop.keyOutTemporalEase(k + 1));
}

// Helper: find keyframe index by keyIndex or timeInSeconds
function resolveKeyIndex(prop, spec) {
    if (spec.keyIndex !== undefined && spec.keyIndex !== null) {
        var idx = parseInt(spec.keyIndex, 10);
        if (idx < 1 || idx > prop.numKeys) {
            throw new Error("keyIndex " + idx + " out of range (1.." + prop.numKeys + ")");
        }
        return idx;
    }
    if (spec.timeInSeconds !== undefined && spec.timeInSeconds !== null) {
        var targetT = parseFloat(spec.timeInSeconds);
        var nearest = prop.nearestKeyIndex(targetT);
        if (Math.abs(prop.keyTime(nearest) - targetT) <= 0.005) {
            return nearest;
        }
        throw new Error("No keyframe found near time " + targetT + "s (nearest is at " + prop.keyTime(nearest) + "s)");
    }
    return null;
}

// Helper: apply generic curve settings to a single keyframe index
function applySingleKeyframeCurve(prop, k, cfg) {
    // Optional cubicBezier applied to segment [k -> k+1]
    if (cfg.cubicBezier) {
        applyCubicBezierSegment(prop, k, cfg.cubicBezier);
    }

    // Interpolation types
    var inType = parseInterpolationType(cfg.inType || cfg.interpolationType);
    var outType = parseInterpolationType(cfg.outType || cfg.interpolationType);

    // If ease is provided without explicit type, switch that side to BEZIER so ease takes effect
    var hasInEase = (cfg.inEase !== undefined && cfg.inEase !== null) || cfg.inSpeed !== undefined || cfg.inInfluence !== undefined;
    var hasOutEase = (cfg.outEase !== undefined && cfg.outEase !== null) || cfg.outSpeed !== undefined || cfg.outInfluence !== undefined;
    if (hasInEase && !inType) inType = KeyframeInterpolationType.BEZIER;
    if (hasOutEase && !outType) outType = KeyframeInterpolationType.BEZIER;

    if (inType || outType) {
        var finalInType = inType || prop.keyInInterpolationType(k);
        var finalOutType = outType || prop.keyOutInterpolationType(k);
        prop.setInterpolationTypeAtKey(k, finalInType, finalOutType);
    }

    // Temporal ease (speed + influence)
    if (hasInEase || hasOutEase) {
        var curIn = prop.keyInTemporalEase(k);
        var curOut = prop.keyOutTemporalEase(k);
        var dimCount = curIn.length;

        var inSpec = cfg.inEase;
        if (!inSpec && (cfg.inSpeed !== undefined || cfg.inInfluence !== undefined)) {
            inSpec = { speed: cfg.inSpeed, influence: cfg.inInfluence };
        }
        var outSpec = cfg.outEase;
        if (!outSpec && (cfg.outSpeed !== undefined || cfg.outInfluence !== undefined)) {
            outSpec = { speed: cfg.outSpeed, influence: cfg.outInfluence };
        }

        var newIn = hasInEase ? buildEaseArray(inSpec, dimCount, curIn) : curIn;
        var newOut = hasOutEase ? buildEaseArray(outSpec, dimCount, curOut) : curOut;
        prop.setTemporalEaseAtKey(k, newIn, newOut);
    }

    if (cfg.temporalContinuous !== undefined && cfg.temporalContinuous !== null) {
        prop.setTemporalContinuousAtKey(k, !!cfg.temporalContinuous);
    }
    if (cfg.temporalAutoBezier !== undefined && cfg.temporalAutoBezier !== null) {
        prop.setTemporalAutoBezierAtKey(k, !!cfg.temporalAutoBezier);
    }

    // Spatial curve controls (Position / Anchor Point / 2D/3D spatial effect points)
    if (isSpatialProperty(prop)) {
        if (cfg.inSpatialTangent !== undefined || cfg.outSpatialTangent !== undefined) {
            var curInTan = prop.keyInSpatialTangent(k);
            var curOutTan = prop.keyOutSpatialTangent(k);
            var newInTan = (cfg.inSpatialTangent !== undefined && cfg.inSpatialTangent !== null) ? cfg.inSpatialTangent : curInTan;
            var newOutTan = (cfg.outSpatialTangent !== undefined && cfg.outSpatialTangent !== null) ? cfg.outSpatialTangent : curOutTan;
            prop.setSpatialTangentsAtKey(k, newInTan, newOutTan);
        }
        if (cfg.spatialContinuous !== undefined && cfg.spatialContinuous !== null) {
            prop.setSpatialContinuousAtKey(k, !!cfg.spatialContinuous);
        }
        if (cfg.spatialAutoBezier !== undefined && cfg.spatialAutoBezier !== null) {
            prop.setSpatialAutoBezierAtKey(k, !!cfg.spatialAutoBezier);
        }
        if (cfg.roving !== undefined && cfg.roving !== null) {
            prop.setRovingAtKey(k, !!cfg.roving);
        }
    }
}

// --- getKeyframeCurves: inspect all keyframes and their temporal/spatial curves on any property ---
function getKeyframeCurves(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var layer = resolveLayer(comp, args);
        var prop = resolveLayerProperty(layer, args);

        var keys = [];
        for (var k = 1; k <= prop.numKeys; k++) {
            keys.push(readKeyframeCurveInfo(prop, k));
        }

        return JSON.stringify({
            status: "success",
            composition: comp.name,
            layer: { name: layer.name, index: layer.index },
            property: {
                name: prop.name,
                matchName: prop.matchName,
                valueType: getPropertyValueTypeName(prop.propertyValueType),
                isSpatial: isSpatialProperty(prop),
                numKeys: prop.numKeys
            },
            keyframes: keys
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- setKeyframeCurve: generically adjust temporal & spatial curves on any keyframed property ---
function setKeyframeCurve(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var layer = resolveLayer(comp, args);
        var prop = resolveLayerProperty(layer, args);

        if (!prop.canVaryOverTime) {
            throw new Error("Property '" + prop.name + "' cannot be keyframed");
        }

        // Batch per-keyframe mode: args.keyframes = [{ keyIndex/timeInSeconds, value?, inType?, outType?, inEase?, outEase?, cubicBezier?, inSpatialTangent?, outSpatialTangent?, ... }]
        if (args.keyframes && args.keyframes instanceof Array && args.keyframes.length > 0) {
            // Pass 1: if any entry supplies timeInSeconds + value, create/update those keyframes first so all key indices exist
            for (var p1 = 0; p1 < args.keyframes.length; p1++) {
                var entry1 = args.keyframes[p1];
                if (entry1.value !== undefined && entry1.timeInSeconds !== undefined && entry1.timeInSeconds !== null) {
                    prop.setValueAtTime(parseFloat(entry1.timeInSeconds), entry1.value);
                }
            }
            // Pass 2: apply curve settings
            for (var p2 = 0; p2 < args.keyframes.length; p2++) {
                var entry2 = args.keyframes[p2];
                var kIdx = resolveKeyIndex(prop, entry2);
                if (kIdx === null) {
                    throw new Error("Each item in keyframes[] must specify keyIndex or timeInSeconds");
                }
                applySingleKeyframeCurve(prop, kIdx, entry2);
            }
        } else {
            if (prop.numKeys === 0) {
                throw new Error("Property '" + prop.name + "' has no keyframes");
            }

            // Determine target key indices
            var targetKeys = [];
            if (args.keyIndices && args.keyIndices instanceof Array && args.keyIndices.length > 0) {
                for (var ti = 0; ti < args.keyIndices.length; ti++) {
                    var idx = parseInt(args.keyIndices[ti], 10);
                    if (idx < 1 || idx > prop.numKeys) {
                        throw new Error("keyIndex " + idx + " out of range (1.." + prop.numKeys + ")");
                    }
                    targetKeys.push(idx);
                }
            } else if (args.keyIndex !== undefined || args.timeInSeconds !== undefined) {
                targetKeys.push(resolveKeyIndex(prop, args));
            } else {
                // Default: apply to all keyframes (or 1..numKeys-1 if only cubicBezier is passed)
                var limit = (args.cubicBezier && !args.inEase && !args.outEase && !args.interpolationType && !args.inType && !args.outType)
                    ? prop.numKeys - 1
                    : prop.numKeys;
                for (var allK = 1; allK <= limit; allK++) {
                    targetKeys.push(allK);
                }
            }

            for (var t = 0; t < targetKeys.length; t++) {
                applySingleKeyframeCurve(prop, targetKeys[t], args);
            }
        }

        // Return full updated keyframe curve state
        var updatedKeys = [];
        for (var rk = 1; rk <= prop.numKeys; rk++) {
            updatedKeys.push(readKeyframeCurveInfo(prop, rk));
        }

        return JSON.stringify({
            status: "success",
            composition: comp.name,
            layer: { name: layer.name, index: layer.index },
            property: {
                name: prop.name,
                matchName: prop.matchName,
                valueType: getPropertyValueTypeName(prop.propertyValueType),
                isSpatial: isSpatialProperty(prop),
                numKeys: prop.numKeys
            },
            keyframes: updatedKeys
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// Helper: find or create a nested FolderItem in the Project panel (e.g. "Assets/Video")
function findOrCreateProjectFolder(folderPath) {
    if (!folderPath) return null;
    var parts = String(folderPath).replace(/\\/g, "/").split("/");
    var parentFolder = app.project.rootFolder;

    for (var p = 0; p < parts.length; p++) {
        var part = parts[p];
        if (!part) continue;
        var found = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FolderItem && it.name === part && it.parentFolder === parentFolder) {
                found = it;
                break;
            }
        }
        if (!found) {
            found = app.project.items.addFolder(part);
            found.parentFolder = parentFolder;
        }
        parentFolder = found;
    }
    return parentFolder;
}

// Helper: find 1-based project item index for an item
function getProjectItemIndex(targetItem) {
    for (var i = 1; i <= app.project.numItems; i++) {
        if (app.project.item(i) === targetItem) return i;
    }
    return -1;
}

// Helper: serialize basic metadata for a FootageItem or CompItem
function serializeProjectItem(item) {
    var info = {
        id: item.id,
        index: getProjectItemIndex(item),
        name: item.name,
        type: (item instanceof CompItem) ? "Composition" : (item instanceof FootageItem ? "Footage" : "Item"),
        width: item.width || 0,
        height: item.height || 0,
        duration: item.duration || 0,
        frameRate: item.frameRate || 0
    };
    if (item instanceof FootageItem) {
        info.hasVideo = !!item.hasVideo;
        info.hasAudio = !!item.hasAudio;
        if (item.file) {
            info.file = item.file.fsName;
        }
    }
    return info;
}

// Helper: place an AVItem (FootageItem or CompItem) into a composition with optional transform/fit
function placeItemInComp(item, comp, opts) {
    var layer = comp.layers.add(item);

    if (opts.layerName) {
        layer.name = opts.layerName;
    }
    if (opts.startTime !== undefined && opts.startTime !== null) {
        layer.startTime = parseFloat(opts.startTime);
    }
    if (opts.inPoint !== undefined && opts.inPoint !== null) {
        layer.inPoint = parseFloat(opts.inPoint);
    }
    if (opts.outPoint !== undefined && opts.outPoint !== null) {
        layer.outPoint = parseFloat(opts.outPoint);
    } else if (opts.duration !== undefined && opts.duration !== null && parseFloat(opts.duration) > 0) {
        layer.outPoint = layer.inPoint + parseFloat(opts.duration);
    }

    var hasVisual = (item.width && item.width > 0 && item.height && item.height > 0);
    if (hasVisual) {
        if (opts.threeDLayer !== undefined && opts.threeDLayer !== null) {
            layer.threeDLayer = !!opts.threeDLayer;
        }
        if (opts.fitToComp) {
            var mode = String(opts.fitToComp).toLowerCase();
            var sx = (comp.width / item.width) * 100;
            var sy = (comp.height / item.height) * 100;
            if (mode === "contain" || mode === "fit") {
                var sMin = Math.min(sx, sy);
                layer.property("Scale").setValue(layer.threeDLayer ? [sMin, sMin, 100] : [sMin, sMin]);
            } else if (mode === "cover" || mode === "fill") {
                var sMax = Math.max(sx, sy);
                layer.property("Scale").setValue(layer.threeDLayer ? [sMax, sMax, 100] : [sMax, sMax]);
            } else if (mode === "stretch") {
                layer.property("Scale").setValue(layer.threeDLayer ? [sx, sy, 100] : [sx, sy]);
            }
        }
        if (opts.position !== undefined && opts.position !== null) {
            layer.property("Position").setValue(opts.position);
        }
        if (opts.scale !== undefined && opts.scale !== null) {
            layer.property("Scale").setValue(opts.scale);
        }
        if (opts.opacity !== undefined && opts.opacity !== null) {
            layer.property("Opacity").setValue(opts.opacity);
        }
    }

    var layerResult = {
        name: layer.name,
        index: layer.index,
        startTime: layer.startTime,
        inPoint: layer.inPoint,
        outPoint: layer.outPoint
    };
    if (hasVisual) {
        layerResult.position = layer.property("Position").value;
        layerResult.scale = layer.property("Scale").value;
        layerResult.threeDLayer = layer.threeDLayer;
    }
    return layerResult;
}

// --- importFootage: import media/material file into the project and optionally add to a comp ---
function importFootage(args) {
    try {
        args = args || {};
        if (!args.filePath) {
            throw new Error("filePath is required");
        }

        var fileObj = new File(args.filePath);
        if (!fileObj.exists) {
            throw new Error("File does not exist: " + args.filePath);
        }

        var io = new ImportOptions(fileObj);

        if (args.sequence) {
            io.sequence = true;
            if (args.forceAlphabetical !== undefined) {
                io.forceAlphabetical = !!args.forceAlphabetical;
            }
        }

        if (args.importAs) {
            var mode = String(args.importAs).toLowerCase();
            var targetType = null;
            if (mode === "footage") targetType = ImportAsType.FOOTAGE;
            else if (mode === "comp" || mode === "composition") targetType = ImportAsType.COMP;
            else if (mode === "compcroppedlayers" || mode === "comp_cropped_layers") targetType = ImportAsType.COMP_CROPPED_LAYERS;
            else if (mode === "project") targetType = ImportAsType.PROJECT;
            else throw new Error("Invalid importAs value '" + args.importAs + "'. Use 'footage', 'comp', 'compCroppedLayers', or 'project'.");

            if (io.canImportAs(targetType)) {
                io.importAs = targetType;
            } else {
                throw new Error("File '" + fileObj.name + "' cannot be imported as '" + args.importAs + "'");
            }
        }

        var importedItem = app.project.importFile(io);
        if (!importedItem) {
            throw new Error("After Effects returned null when importing: " + args.filePath);
        }

        if (args.name) {
            importedItem.name = args.name;
        }

        if (args.folderName) {
            var folder = findOrCreateProjectFolder(args.folderName);
            if (folder) {
                importedItem.parentFolder = folder;
            }
        }

        var response = {
            status: "success",
            message: "Footage imported successfully",
            item: serializeProjectItem(importedItem)
        };

        if (args.addToComp) {
            var comp = resolveComposition(args);
            response.composition = { name: comp.name, id: comp.id };
            response.layer = placeItemInComp(importedItem, comp, args);
        }

        return JSON.stringify(response, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- addItemToComp: add an existing Project panel item (footage or precomp) into a composition ---
function addItemToComp(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);

        var targetItem = null;
        if (args.itemIndex !== undefined && args.itemIndex !== null) {
            var idx = parseInt(args.itemIndex, 10);
            if (idx < 1 || idx > app.project.numItems) {
                throw new Error("itemIndex out of bounds: " + idx);
            }
            targetItem = app.project.item(idx);
        } else if (args.itemId !== undefined && args.itemId !== null) {
            for (var i = 1; i <= app.project.numItems; i++) {
                if (app.project.item(i).id === args.itemId) {
                    targetItem = app.project.item(i);
                    break;
                }
            }
        } else if (args.itemName) {
            for (var j = 1; j <= app.project.numItems; j++) {
                if (app.project.item(j).name === args.itemName) {
                    targetItem = app.project.item(j);
                    break;
                }
            }
        } else {
            throw new Error("Must provide itemIndex, itemId, or itemName");
        }

        if (!targetItem) {
            throw new Error("Project item not found");
        }
        if (!(targetItem instanceof AVItem)) {
            throw new Error("Project item '" + targetItem.name + "' cannot be added as a layer (must be Footage or Composition)");
        }

        var layerInfo = placeItemInComp(targetItem, comp, args);

        return JSON.stringify({
            status: "success",
            message: "Item added to composition successfully",
            composition: { name: comp.name, id: comp.id },
            item: serializeProjectItem(targetItem),
            layer: layerInfo
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- captureFrame: render a PNG snapshot of a composition at a given time ---
function captureFrame(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);

        var targetTime = (args.timeInSeconds !== undefined && args.timeInSeconds !== null)
            ? parseFloat(args.timeInSeconds)
            : comp.time;

        if (isNaN(targetTime) || targetTime < 0) {
            targetTime = 0;
        }
        var maxValidTime = Math.max(0, comp.duration - (1 / comp.frameRate));
        if (targetTime > maxValidTime) {
            targetTime = maxValidTime;
        }

        var fileName = args.fileName || "ae_frame_snapshot.png";
        // Strip any directory separators to keep writes inside the bridge folder
        fileName = String(fileName).replace(/^.*[\\\/]/, "");
        if (!fileName || fileName.indexOf(".png") === -1) {
            fileName = "ae_frame_snapshot.png";
        }

        var outPath = getBridgeFolderPath() + "/" + fileName;
        var outFile = new File(outPath);
        if (outFile.exists) {
            outFile.remove();
        }

        comp.saveFrameToPng(targetTime, outFile);

        return JSON.stringify({
            status: "success",
            message: "Frame capture requested successfully",
            composition: {
                name: comp.name,
                width: comp.width,
                height: comp.height,
                frameRate: comp.frameRate,
                duration: comp.duration
            },
            timeInSeconds: targetTime,
            filePath: outFile.fsName
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- setCompositionProperties: set duration, frameRate, etc. on active or named comp ---
function setCompositionProperties(args) {
    try {
        var compName = args.compName || "";
        var comp = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.name === compName) { comp = item; break; }
        }
        if (!comp) {
            if (app.project.activeItem instanceof CompItem) { comp = app.project.activeItem; }
            else { throw new Error("No composition found with name '" + compName + "' and no active composition"); }
        }
        var changed = [];
        if (args.duration !== undefined && args.duration !== null) { comp.duration = args.duration; changed.push("duration"); }
        if (args.frameRate !== undefined && args.frameRate !== null) { comp.frameRate = args.frameRate; changed.push("frameRate"); }
        if (args.width !== undefined && args.width !== null && args.height !== undefined && args.height !== null) {
            comp.width = args.width; comp.height = args.height; changed.push("dimensions");
        }
        return JSON.stringify({
            status: "success",
            composition: { name: comp.name, duration: comp.duration, frameRate: comp.frameRate, width: comp.width, height: comp.height },
            changedProperties: changed
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// Functions for each script type
function getProjectInfo() {
    var project = app.project;
    var result = {
        projectName: project.file ? project.file.name : "Untitled Project",
        path: project.file ? project.file.fsName : "",
        numItems: project.numItems,
        bitsPerChannel: project.bitsPerChannel,
        timeMode: project.timeDisplayType === TimeDisplayType.FRAMES ? "Frames" : "Timecode",
        items: []
    };

    // Count item types
    var countByType = {
        compositions: 0,
        footage: 0,
        folders: 0,
        solids: 0
    };

    // Get item information (limited for performance)
    for (var i = 1; i <= Math.min(project.numItems, 50); i++) {
        var item = project.item(i);
        var itemType = "";
        
        if (item instanceof CompItem) {
            itemType = "Composition";
            countByType.compositions++;
        } else if (item instanceof FolderItem) {
            itemType = "Folder";
            countByType.folders++;
        } else if (item instanceof FootageItem) {
            if (item.mainSource instanceof SolidSource) {
                itemType = "Solid";
                countByType.solids++;
            } else {
                itemType = "Footage";
                countByType.footage++;
            }
        }
        
        result.items.push({
            id: item.id,
            name: item.name,
            type: itemType
        });
    }
    
    result.itemCounts = countByType;

    // Include active composition metadata if available
    if (app.project.activeItem instanceof CompItem) {
        var ac = app.project.activeItem;
        result.activeComp = {
            id: ac.id,
            name: ac.name,
            width: ac.width,
            height: ac.height,
            duration: ac.duration,
            frameRate: ac.frameRate,
            numLayers: ac.numLayers
        };
    }

    return JSON.stringify(result, null, 2);
}

function listCompositions() {
    var project = app.project;
    var result = {
        compositions: []
    };
    
    // Loop through items in the project
    for (var i = 1; i <= project.numItems; i++) {
        var item = project.item(i);
        
        // Check if the item is a composition
        if (item instanceof CompItem) {
            result.compositions.push({
                id: item.id,
                name: item.name,
                duration: item.duration,
                frameRate: item.frameRate,
                width: item.width,
                height: item.height,
                numLayers: item.numLayers
            });
        }
    }
    
    return JSON.stringify(result, null, 2);
}

function getLayerInfo() {
    var project = app.project;
    var result = {
        layers: []
    };
    
    // Get the active composition
    var activeComp = null;
    if (app.project.activeItem instanceof CompItem) {
        activeComp = app.project.activeItem;
    } else {
        return JSON.stringify({ error: "No active composition" }, null, 2);
    }
    
    // Loop through layers in the active composition
    for (var i = 1; i <= activeComp.numLayers; i++) {
        var layer = activeComp.layer(i);
        var layerInfo = {
            index: layer.index,
            name: layer.name,
            enabled: layer.enabled,
            locked: layer.locked,
            threeDLayer: layer.threeDLayer,
            position: layer.property("Position").value,
            inPoint: layer.inPoint,
            outPoint: layer.outPoint
        };
        
        result.layers.push(layerInfo);
    }
    
    return JSON.stringify(result, null, 2);
}

// --- Generic Color Parser Helper (supports "#RRGGBB", [0..1], or [0..255]) ---
function parseColorRgb(val) {
    if (!val) return [1, 1, 1];
    if (typeof val === "string") {
        var h = val.replace(/^#/, "");
        if (h.length === 3) {
            h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
        }
        if (h.length === 6) {
            return [
                parseInt(h.substring(0, 2), 16) / 255.0,
                parseInt(h.substring(2, 4), 16) / 255.0,
                parseInt(h.substring(4, 6), 16) / 255.0
            ];
        }
        throw new Error("Invalid hex color string: " + val);
    }
    if (val instanceof Array && val.length >= 3) {
        var r = parseFloat(val[0]), g = parseFloat(val[1]), b = parseFloat(val[2]);
        if (r > 1 || g > 1 || b > 1) {
            return [r / 255.0, g / 255.0, b / 255.0];
        }
        return [r, g, b];
    }
    throw new Error("Color must be '#RRGGBB' or [r, g, b]");
}

// Helper: find a project item by itemIndex, itemId, or itemName
function resolveProjectItem(args) {
    if (args.itemIndex !== undefined && args.itemIndex !== null) {
        var idx = parseInt(args.itemIndex, 10);
        if (idx < 1 || idx > app.project.numItems) {
            throw new Error("itemIndex out of bounds: " + idx);
        }
        return app.project.item(idx);
    }
    if (args.itemId !== undefined && args.itemId !== null) {
        for (var i = 1; i <= app.project.numItems; i++) {
            if (app.project.item(i).id === args.itemId) return app.project.item(i);
        }
    }
    if (args.itemName) {
        for (var j = 1; j <= app.project.numItems; j++) {
            if (app.project.item(j).name === args.itemName) return app.project.item(j);
        }
    }
    throw new Error("Project item not found (provide itemIndex, itemId, or itemName)");
}

// Helper: map blend mode string to BlendingMode enum
function parseBlendMode(modeStr) {
    var modes = {
        "normal": BlendingMode.NORMAL,
        "add": BlendingMode.ADD,
        "multiply": BlendingMode.MULTIPLY,
        "screen": BlendingMode.SCREEN,
        "overlay": BlendingMode.OVERLAY,
        "softLight": BlendingMode.SOFT_LIGHT,
        "hardLight": BlendingMode.HARD_LIGHT,
        "colorDodge": BlendingMode.COLOR_DODGE,
        "colorBurn": BlendingMode.COLOR_BURN,
        "darken": BlendingMode.DARKEN,
        "lighten": BlendingMode.LIGHTEN,
        "difference": BlendingMode.DIFFERENCE,
        "exclusion": BlendingMode.EXCLUSION,
        "hue": BlendingMode.HUE,
        "saturation": BlendingMode.SATURATION,
        "color": BlendingMode.COLOR,
        "luminosity": BlendingMode.LUMINOSITY
    };
    return modes[modeStr];
}

// --- createAdvancedShapeLayer: multi-group vector Shape Layer with custom Bezier paths, stroke-only outlines, dashes, and Trim Paths ---
function createAdvancedShapeLayer(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var groups = args.groups;
        if (!groups || !(groups instanceof Array) || groups.length === 0) {
            throw new Error("groups array with at least one shape group is required");
        }

        var sl = comp.layers.addShape();
        sl.name = args.name || "Advanced Shape Layer";

        var rootContents = sl.property("ADBE Root Vectors Group");
        var createdGroups = [];

        for (var gi = 0; gi < groups.length; gi++) {
            var gSpec = groups[gi] || {};
            var grp = rootContents.addProperty("ADBE Vector Group");
            grp.name = gSpec.name || ("Group " + (gi + 1));
            var gc = grp.property("ADBE Vectors Group");

            var gType = String(gSpec.type || "rect").toLowerCase();
            if (gType === "rect" || gType === "rectangle") {
                var rc = gc.addProperty("ADBE Vector Shape - Rect");
                if (gSpec.size) rc.property("ADBE Vector Rect Size").setValue(gSpec.size);
                if (gSpec.position) rc.property("ADBE Vector Rect Position").setValue(gSpec.position);
                if (gSpec.roundness !== undefined && gSpec.roundness !== null) {
                    rc.property("ADBE Vector Rect Roundness").setValue(parseFloat(gSpec.roundness));
                }
            } else if (gType === "ellipse" || gType === "circle") {
                var el = gc.addProperty("ADBE Vector Shape - Ellipse");
                if (gSpec.size) el.property("ADBE Vector Ellipse Size").setValue(gSpec.size);
                if (gSpec.position) el.property("ADBE Vector Ellipse Position").setValue(gSpec.position);
            } else if (gType === "polygon" || gType === "star") {
                var st = gc.addProperty("ADBE Vector Shape - Star");
                st.property("ADBE Vector Star Type").setValue(gType === "star" ? 1 : 2); // 1=Star, 2=Polygon in AE matchName
                if (gSpec.points !== undefined) st.property("ADBE Vector Star Points").setValue(parseFloat(gSpec.points));
                if (gSpec.position) st.property("ADBE Vector Star Position").setValue(gSpec.position);
                if (gSpec.outerRadius !== undefined) st.property("ADBE Vector Star Outer Radius").setValue(parseFloat(gSpec.outerRadius));
                else if (gSpec.size) st.property("ADBE Vector Star Outer Radius").setValue(parseFloat(gSpec.size[0]) / 2);
                if (gType === "star" && gSpec.innerRadius !== undefined) {
                    st.property("ADBE Vector Star Inner Radius").setValue(parseFloat(gSpec.innerRadius));
                }
            } else if (gType === "path") {
                if (!gSpec.vertices || !(gSpec.vertices instanceof Array) || gSpec.vertices.length < 2) {
                    throw new Error("Group '" + grp.name + "' with type 'path' requires vertices[] with at least 2 points");
                }
                var pg = gc.addProperty("ADBE Vector Shape - Group");
                var sh = new Shape();
                sh.vertices = gSpec.vertices;
                if (gSpec.inTangents && gSpec.inTangents.length === gSpec.vertices.length) {
                    sh.inTangents = gSpec.inTangents;
                }
                if (gSpec.outTangents && gSpec.outTangents.length === gSpec.vertices.length) {
                    sh.outTangents = gSpec.outTangents;
                }
                sh.closed = (gSpec.closed !== undefined) ? !!gSpec.closed : true;
                pg.property("ADBE Vector Shape").setValue(sh);
            } else {
                throw new Error("Unsupported shape group type: " + gType);
            }

            // Optional Stroke (supports dashes, round caps/joins, stroke-only shapes!)
            if (gSpec.stroke && gSpec.stroke.width > 0) {
                var strokeProp = gc.addProperty("ADBE Vector Graphic - Stroke");
                strokeProp.property("ADBE Vector Stroke Color").setValue(parseColorRgb(gSpec.stroke.color || "#FFFFFF"));
                strokeProp.property("ADBE Vector Stroke Width").setValue(parseFloat(gSpec.stroke.width));
                if (gSpec.stroke.opacity !== undefined) {
                    strokeProp.property("ADBE Vector Stroke Opacity").setValue(parseFloat(gSpec.stroke.opacity));
                }
                if (gSpec.stroke.lineCap) {
                    var lcMap = { "butt": 1, "round": 2, "projecting": 3 };
                    var lcVal = lcMap[String(gSpec.stroke.lineCap).toLowerCase()];
                    if (lcVal) strokeProp.property("ADBE Vector Stroke Line Cap").setValue(lcVal);
                }
                if (gSpec.stroke.lineJoin) {
                    var ljMap = { "miter": 1, "round": 2, "bevel": 3 };
                    var ljVal = ljMap[String(gSpec.stroke.lineJoin).toLowerCase()];
                    if (ljVal) strokeProp.property("ADBE Vector Stroke Line Join").setValue(ljVal);
                }
                if (gSpec.stroke.dashes && gSpec.stroke.dashes instanceof Array && gSpec.stroke.dashes.length > 0) {
                    var dashesGroup = strokeProp.property("ADBE Vector Stroke Dashes");
                    var dashMatchNames = [
                        "ADBE Vector Stroke Dash 1", "ADBE Vector Stroke Gap 1",
                        "ADBE Vector Stroke Dash 2", "ADBE Vector Stroke Gap 2",
                        "ADBE Vector Stroke Dash 3", "ADBE Vector Stroke Gap 3"
                    ];
                    for (var di = 0; di < Math.min(gSpec.stroke.dashes.length, dashMatchNames.length); di++) {
                        dashesGroup.addProperty(dashMatchNames[di]).setValue(parseFloat(gSpec.stroke.dashes[di]));
                    }
                    if (gSpec.stroke.dashOffset !== undefined) {
                        dashesGroup.addProperty("ADBE Vector Stroke Offset").setValue(parseFloat(gSpec.stroke.dashOffset));
                    }
                }
            }

            // Optional Fill (omit to create clean stroke-only shapes!)
            if (gSpec.fill) {
                var fillProp = gc.addProperty("ADBE Vector Graphic - Fill");
                fillProp.property("ADBE Vector Fill Color").setValue(parseColorRgb(gSpec.fill.color || "#FFFFFF"));
                if (gSpec.fill.opacity !== undefined) {
                    fillProp.property("ADBE Vector Fill Opacity").setValue(parseFloat(gSpec.fill.opacity));
                }
            }

            // Optional Trim Paths
            if (gSpec.trimPaths) {
                var tr = gc.addProperty("ADBE Vector Filter - Trim");
                if (gSpec.trimPaths.start !== undefined) tr.property("ADBE Vector Trim Start").setValue(parseFloat(gSpec.trimPaths.start));
                if (gSpec.trimPaths.end !== undefined) tr.property("ADBE Vector Trim End").setValue(parseFloat(gSpec.trimPaths.end));
                if (gSpec.trimPaths.offset !== undefined) tr.property("ADBE Vector Trim Offset").setValue(parseFloat(gSpec.trimPaths.offset));
            }

            // Optional Group Transform
            if (gSpec.transform) {
                var gTr = grp.property("ADBE Vector Transform Group");
                if (gSpec.transform.anchorPoint) gTr.property("ADBE Vector Anchor").setValue(gSpec.transform.anchorPoint);
                if (gSpec.transform.position) gTr.property("ADBE Vector Position").setValue(gSpec.transform.position);
                if (gSpec.transform.scale) gTr.property("ADBE Vector Scale").setValue(gSpec.transform.scale);
                if (gSpec.transform.rotation !== undefined) gTr.property("ADBE Vector Rotation").setValue(parseFloat(gSpec.transform.rotation));
                if (gSpec.transform.skew !== undefined) gTr.property("ADBE Vector Skew").setValue(parseFloat(gSpec.transform.skew));
                if (gSpec.transform.skewAxis !== undefined) gTr.property("ADBE Vector Skew Axis").setValue(parseFloat(gSpec.transform.skewAxis));
                if (gSpec.transform.opacity !== undefined) gTr.property("ADBE Vector Group Opacity").setValue(parseFloat(gSpec.transform.opacity));
            }

            createdGroups.push({ name: grp.name, type: gType });
        }

        // Layer-level properties
        if (args.threeDLayer !== undefined) sl.threeDLayer = !!args.threeDLayer;
        var lTr = sl.property("ADBE Transform Group");
        if (args.anchorPoint) lTr.property("ADBE Anchor Point").setValue(args.anchorPoint);
        if (args.position) lTr.property("ADBE Position").setValue(args.position);
        if (args.scale) lTr.property("ADBE Scale").setValue(args.scale);
        if (args.rotation !== undefined) {
            lTr.property(sl.threeDLayer ? "ADBE Rotate Z" : "ADBE Rotate Z").setValue(parseFloat(args.rotation));
        }
        if (args.opacity !== undefined) lTr.property("ADBE Opacity").setValue(parseFloat(args.opacity));
        if (args.motionBlur !== undefined) sl.motionBlur = !!args.motionBlur;
        if (args.blendMode) {
            var bm = parseBlendMode(args.blendMode);
            if (bm !== undefined) sl.blendingMode = bm;
        }
        if (args.startTime !== undefined) sl.startTime = parseFloat(args.startTime);
        if (args.inPoint !== undefined) sl.inPoint = parseFloat(args.inPoint);
        if (args.outPoint !== undefined) sl.outPoint = parseFloat(args.outPoint);
        else if (args.duration !== undefined && parseFloat(args.duration) > 0) {
            sl.outPoint = sl.inPoint + parseFloat(args.duration);
        }

        return JSON.stringify({
            status: "success",
            message: "Advanced shape layer created successfully",
            composition: comp.name,
            layer: {
                name: sl.name,
                index: sl.index,
                inPoint: sl.inPoint,
                outPoint: sl.outPoint,
                groups: createdGroups
            }
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() + (error.line ? " (line " + error.line + ")" : "") }, null, 2);
    }
}

// --- setLayerHierarchy: parenting, AE 2023+ arbitrary track mattes, stack ordering, motionBlur, anchorPoint, timing ---
function setLayerHierarchy(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var layer = resolveLayer(comp, args);
        var changed = [];

        // 1. Parenting (with optional local transform override to avoid AE auto-compensation surprises)
        if (args.clearParent) {
            layer.parent = null;
            changed.push("clearParent");
        } else if (args.parentLayerIndex !== undefined || args.parentLayerName) {
            var parentLayer = resolveLayer(comp, {
                layerIndex: args.parentLayerIndex,
                layerName: args.parentLayerName
            });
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

        // 2. AE 2023+ arbitrary Track Matte (layer.setTrackMatte) with fallback to legacy trackMatteType
        if (args.trackMatteType !== undefined && args.trackMatteType !== null) {
            var matteMap = {
                "none": TrackMatteType.NO_TRACK_MATTE,
                "alpha": TrackMatteType.ALPHA,
                "alphaInverted": TrackMatteType.ALPHA_INVERTED,
                "luma": TrackMatteType.LUMA,
                "lumaInverted": TrackMatteType.LUMA_INVERTED
            };
            var mType = matteMap[args.trackMatteType];
            if (mType === undefined) {
                throw new Error("Invalid trackMatteType: " + args.trackMatteType);
            }
            if (mType === TrackMatteType.NO_TRACK_MATTE) {
                if (typeof layer.removeTrackMatte === "function") layer.removeTrackMatte();
                else layer.trackMatteType = TrackMatteType.NO_TRACK_MATTE;
                changed.push("removeTrackMatte");
            } else if ((args.trackMatteLayerIndex !== undefined || args.trackMatteLayerName) && typeof layer.setTrackMatte === "function") {
                var matteLayer = resolveLayer(comp, {
                    layerIndex: args.trackMatteLayerIndex,
                    layerName: args.trackMatteLayerName
                });
                layer.setTrackMatte(matteLayer, mType);
                if (args.keepMatteVisible) {
                    matteLayer.enabled = true;
                }
                changed.push("setTrackMatte");
            } else {
                layer.trackMatteType = mType;
                changed.push("trackMatteType");
            }
        }

        // 3. Layer stack ordering
        if (args.moveToBeginning) { layer.moveToBeginning(); changed.push("moveToBeginning"); }
        else if (args.moveToEnd) { layer.moveToEnd(); changed.push("moveToEnd"); }
        else if (args.moveBeforeLayerIndex !== undefined) {
            layer.moveBefore(comp.layer(parseInt(args.moveBeforeLayerIndex, 10)));
            changed.push("moveBefore");
        } else if (args.moveAfterLayerIndex !== undefined) {
            layer.moveAfter(comp.layer(parseInt(args.moveAfterLayerIndex, 10)));
            changed.push("moveAfter");
        }

        // 4. Compositing switches, anchorPoint, and independent startTime/inPoint/outPoint
        if (args.anchorPoint) {
            layer.property("ADBE Transform Group").property("ADBE Anchor Point").setValue(args.anchorPoint);
            changed.push("anchorPoint");
        }
        if (args.motionBlur !== undefined) { layer.motionBlur = !!args.motionBlur; changed.push("motionBlur"); }
        if (args.collapseTransformation !== undefined && layer.canSetCollapseTransformation) {
            layer.collapseTransformation = !!args.collapseTransformation;
            changed.push("collapseTransformation");
        }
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
            layer: {
                name: layer.name,
                index: layer.index,
                parent: layer.parent ? { name: layer.parent.name, index: layer.parent.index } : null,
                motionBlur: layer.motionBlur,
                inPoint: layer.inPoint,
                outPoint: layer.outPoint,
                startTime: layer.startTime
            },
            changedProperties: changed
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- precomposeLayers: precompose specified layers into a nested sub-composition ---
function precomposeLayers(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var indices = [];

        if (args.layerIndices && args.layerIndices instanceof Array && args.layerIndices.length > 0) {
            for (var i = 0; i < args.layerIndices.length; i++) {
                var idx = parseInt(args.layerIndices[i], 10);
                if (idx < 1 || idx > comp.numLayers) throw new Error("Layer index out of bounds: " + idx);
                indices.push(idx);
            }
        } else if (args.layerNames && args.layerNames instanceof Array && args.layerNames.length > 0) {
            for (var n = 0; n < args.layerNames.length; n++) {
                var targetName = args.layerNames[n];
                var found = false;
                for (var li = 1; li <= comp.numLayers; li++) {
                    if (comp.layer(li).name === targetName) {
                        indices.push(li);
                        found = true;
                        break;
                    }
                }
                if (!found) throw new Error("Layer not found: " + targetName);
            }
        } else {
            throw new Error("Must provide layerIndices[] or layerNames[]");
        }

        var precompName = args.name || "Pre-comp";
        var moveAllAttributes = (args.moveAllAttributes !== undefined) ? !!args.moveAllAttributes : true;
        var newComp = comp.layers.precompose(indices, precompName, moveAllAttributes);

        if (args.folderName) {
            var folder = findOrCreateProjectFolder(args.folderName);
            if (folder) newComp.parentFolder = folder;
        }
        if (args.motionBlur !== undefined) newComp.motionBlur = !!args.motionBlur;
        if (args.shutterAngle !== undefined) newComp.shutterAngle = parseFloat(args.shutterAngle);
        if (args.openNewComp) newComp.openInViewer();

        return JSON.stringify({
            status: "success",
            message: "Layers precomposed successfully",
            parentComposition: comp.name,
            precomp: serializeProjectItem(newComp)
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- manageProjectItems: create folders, move/rename/delete items, open comp in Viewer, update comp settings ---
function manageProjectItems(args) {
    try {
        args = args || {};
        var action = String(args.action || "").toLowerCase();
        if (!action) throw new Error("action is required ('createFolder', 'moveItem', 'renameItem', 'deleteItem', 'openComp', 'setCompSettings')");

        if (action === "createfolder") {
            if (!args.folderPath) throw new Error("folderPath is required");
            var folder = findOrCreateProjectFolder(args.folderPath);
            return JSON.stringify({
                status: "success",
                action: "createFolder",
                folder: { id: folder.id, index: getProjectItemIndex(folder), name: folder.name }
            }, null, 2);
        }

        if (action === "moveitem") {
            var itemToMove = resolveProjectItem(args);
            var destFolder = args.folderPath ? findOrCreateProjectFolder(args.folderPath) : app.project.rootFolder;
            itemToMove.parentFolder = destFolder;
            return JSON.stringify({
                status: "success",
                action: "moveItem",
                item: serializeProjectItem(itemToMove),
                destinationFolder: destFolder === app.project.rootFolder ? "/" : destFolder.name
            }, null, 2);
        }

        if (action === "renameitem") {
            if (!args.newName) throw new Error("newName is required");
            var itemToRename = resolveProjectItem(args);
            var oldName = itemToRename.name;
            itemToRename.name = args.newName;
            return JSON.stringify({
                status: "success",
                action: "renameItem",
                oldName: oldName,
                item: serializeProjectItem(itemToRename)
            }, null, 2);
        }

        if (action === "deleteitem") {
            var itemToDel = resolveProjectItem(args);
            var delInfo = { id: itemToDel.id, name: itemToDel.name };
            itemToDel.remove();
            return JSON.stringify({ status: "success", action: "deleteItem", deleted: delInfo }, null, 2);
        }

        if (action === "opencomp") {
            var compToOpen = resolveComposition(args);
            compToOpen.openInViewer();
            return JSON.stringify({
                status: "success",
                action: "openComp",
                composition: serializeProjectItem(compToOpen)
            }, null, 2);
        }

        if (action === "setcompsettings") {
            var comp = resolveComposition(args);
            var changed = [];
            if (args.width !== undefined && args.height !== undefined) {
                comp.width = parseInt(args.width, 10);
                comp.height = parseInt(args.height, 10);
                changed.push("dimensions");
            }
            if (args.duration !== undefined) { comp.duration = parseFloat(args.duration); changed.push("duration"); }
            if (args.frameRate !== undefined) { comp.frameRate = parseFloat(args.frameRate); changed.push("frameRate"); }
            if (args.motionBlur !== undefined) { comp.motionBlur = !!args.motionBlur; changed.push("motionBlur"); }
            if (args.shutterAngle !== undefined) { comp.shutterAngle = parseFloat(args.shutterAngle); changed.push("shutterAngle"); }
            if (args.shutterPhase !== undefined) { comp.shutterPhase = parseFloat(args.shutterPhase); changed.push("shutterPhase"); }
            if (args.bgColor !== undefined) { comp.bgColor = parseColorRgb(args.bgColor); changed.push("bgColor"); }
            return JSON.stringify({
                status: "success",
                action: "setCompSettings",
                composition: serializeProjectItem(comp),
                motionBlur: comp.motionBlur,
                shutterAngle: comp.shutterAngle,
                changedProperties: changed
            }, null, 2);
        }

        throw new Error("Unsupported action: " + args.action);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- setTextStyle: rich typography formatting (tracking, stroke, justification) & Source Text keyframes ---
function setTextStyle(args) {
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var layer = resolveLayer(comp, args);
        if (!(layer instanceof TextLayer)) {
            throw new Error("Layer '" + layer.name + "' is not a TextLayer");
        }

        var textProp = layer.property("ADBE Text Properties").property("ADBE Text Document");

        function applyDocStyle(td, cfg) {
            if (cfg.resetCharStyle) td.resetCharStyle();
            if (cfg.text !== undefined && cfg.text !== null) td.text = String(cfg.text);
            if (cfg.font) td.font = String(cfg.font);
            if (cfg.fontSize !== undefined) td.fontSize = parseFloat(cfg.fontSize);
            if (cfg.fillColor !== undefined) {
                td.applyFill = true;
                td.fillColor = parseColorRgb(cfg.fillColor);
            }
            if (cfg.applyFill !== undefined) td.applyFill = !!cfg.applyFill;
            if (cfg.strokeColor !== undefined) {
                td.applyStroke = true;
                td.strokeColor = parseColorRgb(cfg.strokeColor);
            }
            if (cfg.strokeWidth !== undefined) td.strokeWidth = parseFloat(cfg.strokeWidth);
            if (cfg.applyStroke !== undefined) td.applyStroke = !!cfg.applyStroke;
            if (cfg.tracking !== undefined) td.tracking = parseFloat(cfg.tracking);
            if (cfg.leading !== undefined) td.leading = parseFloat(cfg.leading);
            if (cfg.allCaps !== undefined) td.allCaps = !!cfg.allCaps;
            if (cfg.smallCaps !== undefined) td.smallCaps = !!cfg.smallCaps;
            if (cfg.justification) {
                var j = String(cfg.justification).toLowerCase();
                if (j === "left") td.justification = ParagraphJustification.LEFT_JUSTIFY;
                else if (j === "center") td.justification = ParagraphJustification.CENTER_JUSTIFY;
                else if (j === "right") td.justification = ParagraphJustification.RIGHT_JUSTIFY;
            }
        }

        // Apply base style first if any non-keyframe fields are provided
        var baseDoc = textProp.value;
        applyDocStyle(baseDoc, args);
        textProp.setValue(baseDoc);

        // Optional Source Text keyframes (e.g., lyric reveal / character scramble / counters)
        var keyedCount = 0;
        if (args.keyframes && args.keyframes instanceof Array && args.keyframes.length > 0) {
            for (var k = 0; k < args.keyframes.length; k++) {
                var kf = args.keyframes[k];
                if (kf.timeInSeconds === undefined || kf.timeInSeconds === null) {
                    throw new Error("Each entry in keyframes[] requires timeInSeconds");
                }
                var kDoc = textProp.value;
                applyDocStyle(kDoc, kf);
                textProp.setValueAtTime(parseFloat(kf.timeInSeconds), kDoc);
                keyedCount++;
            }
        }

        var finalDoc = textProp.value;
        return JSON.stringify({
            status: "success",
            composition: comp.name,
            layer: { name: layer.name, index: layer.index },
            textDocument: {
                text: finalDoc.text,
                font: finalDoc.font,
                fontSize: finalDoc.fontSize,
                tracking: finalDoc.tracking,
                numKeys: textProp.numKeys
            },
            keyframesApplied: keyedCount
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- listInstalledEffects: inspect AE environment & query installed effects (matchName + localized displayName) ---
function listInstalledEffects(args) {
    try {
        args = args || {};
        var query = args.query ? String(args.query).toLowerCase() : "";
        var thirdPartyOnly = !!args.thirdPartyOnly;
        var limit = (args.limit !== undefined && args.limit !== null) ? parseInt(args.limit, 10) : 100;
        if (limit < 0) limit = 0;

        var matched = [];
        var totalScanned = app.effects.length;
        for (var i = 0; i < totalScanned; i++) {
            var ef = app.effects[i];
            var mn = ef.matchName || "";
            var dn = ef.displayName || "";
            var cat = ef.category || "";

            if (thirdPartyOnly && (mn.indexOf("ADBE ") === 0 || mn.indexOf("CC ") === 0 || mn.indexOf("CS ") === 0)) {
                continue;
            }
            if (query) {
                var hay = (mn + " " + dn + " " + cat).toLowerCase();
                if (hay.indexOf(query) === -1) continue;
            }
            matched.push({ matchName: mn, displayName: dn, category: cat });
            if (limit > 0 && matched.length >= limit) break;
        }

        return JSON.stringify({
            status: "success",
            environment: {
                version: app.version,
                isoLanguage: app.isoLanguage,
                totalInstalledEffects: totalScanned
            },
            returnedCount: matched.length,
            effects: matched
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    }
}

// --- captureFramesBatch: extract multiple PNG frames of a comp in one call (explicit times[] or time range + fps) ---
function captureFramesBatch(args) {
    var tmpComp = null;
    try {
        args = args || {};
        var comp = resolveComposition(args);
        var times = [];

        if (args.times && args.times instanceof Array && args.times.length > 0) {
            for (var i = 0; i < args.times.length; i++) {
                times.push(parseFloat(args.times[i]));
            }
        } else {
            var startT = (args.startTime !== undefined) ? parseFloat(args.startTime) : 0;
            var endT = (args.endTime !== undefined) ? parseFloat(args.endTime) : comp.duration;
            var sampleFps = (args.fps !== undefined && parseFloat(args.fps) > 0) ? parseFloat(args.fps) : 2;
            var step = 1.0 / sampleFps;
            for (var t = startT; t <= endT + 0.0001; t += step) {
                times.push(t);
                if (times.length >= 200) break; // safety cap
            }
        }

        if (times.length === 0) throw new Error("No frame timestamps to capture");

        var outFolderPath = args.outputDir ? String(args.outputDir).replace(/\\/g, "/") : (getBridgeFolderPath() + "/batch_" + new Date().getTime());
        var outFolder = new Folder(outFolderPath);
        if (!outFolder.exists) outFolder.create();

        var prefix = args.filePrefix || "frame";
        var renderComp = comp;
        var maxWidth = (args.maxWidth !== undefined && args.maxWidth !== null) ? parseInt(args.maxWidth, 10) : 0;

        if (maxWidth > 0 && maxWidth < comp.width) {
            var scaledH = Math.max(2, Math.round(maxWidth * comp.height / comp.width));
            tmpComp = app.project.items.addComp("_MCP_TMP_BATCH", maxWidth, scaledH, 1.0, comp.duration, comp.frameRate);
            var lyr = tmpComp.layers.add(comp);
            var sc = (maxWidth / comp.width) * 100.0;
            lyr.property("ADBE Transform Group").property("ADBE Scale").setValue([sc, sc]);
            renderComp = tmpComp;
        }

        var maxValidTime = Math.max(0, comp.duration - (1 / comp.frameRate));
        var files = [];
        for (var k = 0; k < times.length; k++) {
            var ts = times[k];
            if (ts < 0) ts = 0;
            if (ts > maxValidTime) ts = maxValidTime;
            var idxStr = ("000" + k).slice(-3);
            var outFile = new File(outFolder.fsName + "/" + prefix + "_" + idxStr + "_" + ts.toFixed(2) + "s.png");
            renderComp.saveFrameToPng(ts, outFile);
            files.push({ index: k, timeInSeconds: ts, filePath: outFile.fsName });
        }

        return JSON.stringify({
            status: "success",
            composition: comp.name,
            outputDir: outFolder.fsName,
            renderResolution: [renderComp.width, renderComp.height],
            frameCount: files.length,
            frames: files
        }, null, 2);
    } catch (error) {
        return JSON.stringify({ status: "error", message: error.toString() }, null, 2);
    } finally {
        if (tmpComp) {
            try { tmpComp.remove(); } catch (eClean) {}
        }
    }
}

// Execute command
function executeCommand(command, args) {
    var result = "";

    logToPanel("Executing command: " + command);
    statusText.text = "Running: " + command;
    panel.update();

    try {
        logToPanel("Attempting to execute: " + command); // Log before switch
        // Use a switch statement for clarity
        switch (command) {
            case "getProjectInfo":
                result = getProjectInfo();
                break;
            case "listCompositions":
                result = listCompositions();
                break;
            case "getLayerInfo":
                result = getLayerInfo();
                break;
            case "createComposition":
                logToPanel("Calling createComposition function...");
                result = createComposition(args);
                logToPanel("Returned from createComposition.");
                break;
            case "createTextLayer":
                logToPanel("Calling createTextLayer function...");
                result = createTextLayer(args);
                logToPanel("Returned from createTextLayer.");
                break;
            case "createShapeLayer":
                logToPanel("Calling createShapeLayer function...");
                result = createShapeLayer(args);
                logToPanel("Returned from createShapeLayer. Result type: " + typeof result);
                break;
            case "createSolidLayer":
                logToPanel("Calling createSolidLayer function...");
                result = createSolidLayer(args);
                logToPanel("Returned from createSolidLayer.");
                break;
            case "setLayerProperties":
                logToPanel("Calling setLayerProperties function...");
                result = setLayerProperties(args);
                logToPanel("Returned from setLayerProperties.");
                break;
            case "setLayerKeyframe":
                logToPanel("Calling setLayerKeyframe function...");
                result = setLayerKeyframe(args.compIndex, args.layerIndex, args.propertyName, args.timeInSeconds, args.value);
                logToPanel("Returned from setLayerKeyframe.");
                break;
            case "setLayerExpression":
                logToPanel("Calling setLayerExpression function...");
                result = setLayerExpression(args.compIndex, args.layerIndex, args.propertyName, args.expressionString);
                logToPanel("Returned from setLayerExpression.");
                break;
            case "applyEffect":
                logToPanel("Calling applyEffect function...");
                result = applyEffect(args);
                logToPanel("Returned from applyEffect.");
                break;
            case "applyEffectTemplate":
                logToPanel("Calling applyEffectTemplate function...");
                result = applyEffectTemplate(args);
                logToPanel("Returned from applyEffectTemplate.");
                break;
            case "bridgeTestEffects":
                logToPanel("Calling bridgeTestEffects function...");
                result = bridgeTestEffects(args);
                logToPanel("Returned from bridgeTestEffects.");
                break;
            case "createCamera":
                logToPanel("Calling createCamera function...");
                result = createCamera(args);
                logToPanel("Returned from createCamera.");
                break;
            case "batchSetLayerProperties":
                logToPanel("Calling batchSetLayerProperties function...");
                result = batchSetLayerProperties(args);
                logToPanel("Returned from batchSetLayerProperties.");
                break;
            case "setCompositionProperties":
                logToPanel("Calling setCompositionProperties function...");
                result = setCompositionProperties(args);
                logToPanel("Returned from setCompositionProperties.");
                break;
            case "duplicateLayer":
                logToPanel("Calling duplicateLayer function...");
                result = duplicateLayer(args);
                logToPanel("Returned from duplicateLayer.");
                break;
            case "deleteLayer":
                logToPanel("Calling deleteLayer function...");
                result = deleteLayer(args);
                logToPanel("Returned from deleteLayer.");
                break;
            case "setLayerMask":
                logToPanel("Calling setLayerMask function...");
                result = setLayerMask(args);
                logToPanel("Returned from setLayerMask.");
                break;
            case "getLayerEffects":
                logToPanel("Calling getLayerEffects function...");
                result = getLayerEffects(args);
                logToPanel("Returned from getLayerEffects.");
                break;
            case "captureFrame":
                logToPanel("Calling captureFrame function...");
                result = captureFrame(args);
                logToPanel("Returned from captureFrame.");
                break;
            case "createNullObject":
                logToPanel("Calling createNullObject function...");
                result = createNullObject(args);
                logToPanel("Returned from createNullObject.");
                break;
            case "setEffectProperties":
                logToPanel("Calling setEffectProperties function...");
                result = setEffectProperties(args);
                logToPanel("Returned from setEffectProperties.");
                break;
            case "removeEffect":
                logToPanel("Calling removeEffect function...");
                result = removeEffect(args);
                logToPanel("Returned from removeEffect.");
                break;
            case "getKeyframeCurves":
                logToPanel("Calling getKeyframeCurves function...");
                result = getKeyframeCurves(args);
                logToPanel("Returned from getKeyframeCurves.");
                break;
            case "setKeyframeCurve":
                logToPanel("Calling setKeyframeCurve function...");
                result = setKeyframeCurve(args);
                logToPanel("Returned from setKeyframeCurve.");
                break;
            case "importFootage":
                logToPanel("Calling importFootage function...");
                result = importFootage(args);
                logToPanel("Returned from importFootage.");
                break;
            case "addItemToComp":
                logToPanel("Calling addItemToComp function...");
                result = addItemToComp(args);
                logToPanel("Returned from addItemToComp.");
                break;
            case "createAdvancedShapeLayer":
                logToPanel("Calling createAdvancedShapeLayer function...");
                result = createAdvancedShapeLayer(args);
                logToPanel("Returned from createAdvancedShapeLayer.");
                break;
            case "setLayerHierarchy":
                logToPanel("Calling setLayerHierarchy function...");
                result = setLayerHierarchy(args);
                logToPanel("Returned from setLayerHierarchy.");
                break;
            case "precomposeLayers":
                logToPanel("Calling precomposeLayers function...");
                result = precomposeLayers(args);
                logToPanel("Returned from precomposeLayers.");
                break;
            case "manageProjectItems":
                logToPanel("Calling manageProjectItems function...");
                result = manageProjectItems(args);
                logToPanel("Returned from manageProjectItems.");
                break;
            case "setTextStyle":
                logToPanel("Calling setTextStyle function...");
                result = setTextStyle(args);
                logToPanel("Returned from setTextStyle.");
                break;
            case "listInstalledEffects":
                logToPanel("Calling listInstalledEffects function...");
                result = listInstalledEffects(args);
                logToPanel("Returned from listInstalledEffects.");
                break;
            case "captureFramesBatch":
                logToPanel("Calling captureFramesBatch function...");
                result = captureFramesBatch(args);
                logToPanel("Returned from captureFramesBatch.");
                break;
            default:
                result = JSON.stringify({ error: "Unknown command: " + command });
        }
        logToPanel("Execution finished for: " + command); // Log after switch
        
        // Save the result (ensure result is always a string)
        logToPanel("Preparing to write result file...");
        var resultString = (typeof result === 'string') ? result : JSON.stringify(result);
        
        // Try to parse the result as JSON to add a timestamp
        try {
            var resultObj = JSON.parse(resultString);
            // Add a timestamp to help identify if we're getting fresh results
            resultObj._responseTimestamp = new Date().toISOString();
            resultObj._commandExecuted = command;
            resultString = JSON.stringify(resultObj, null, 2);
            logToPanel("Added timestamp to result JSON for tracking freshness.");
        } catch (parseError) {
            // If it's not valid JSON, append the timestamp as a comment
            logToPanel("Could not parse result as JSON to add timestamp: " + parseError.toString());
            // We'll still continue with the original string
        }
        
        // Update command file status BEFORE writing result file so rapid back-to-back commands aren't clobbered
        logToPanel("Updating command status to completed...");
        updateCommandStatus("completed");
        logToPanel("Command status updated.");

        var resultFile = new File(getResultFilePath());
        resultFile.encoding = "UTF-8"; // Ensure UTF-8 encoding
        logToPanel("Opening result file for writing...");
        var opened = resultFile.open("w");
        if (!opened) {
            logToPanel("ERROR: Failed to open result file for writing: " + resultFile.fsName);
            throw new Error("Failed to open result file for writing.");
        }
        logToPanel("Writing to result file...");
        var written = resultFile.write(resultString);
        if (!written) {
             logToPanel("ERROR: Failed to write to result file (write returned false): " + resultFile.fsName);
             // Still try to close, but log the error
        }
        logToPanel("Closing result file...");
        var closed = resultFile.close();
         if (!closed) {
             logToPanel("ERROR: Failed to close result file: " + resultFile.fsName);
             // Continue, but log the error
        }
        logToPanel("Result file write process complete.");
        
        logToPanel("Command completed successfully: " + command); // Changed log message
        statusText.text = "Command completed: " + command;
        
    } catch (error) {
        var errorMsg = "ERROR in executeCommand for '" + command + "': " + error.toString() + (error.line ? " (line: " + error.line + ")" : "");
        logToPanel(errorMsg); // Log detailed error
        statusText.text = "Error: " + error.toString();
        
        // Write detailed error to result file
        try {
            logToPanel("Attempting to write ERROR to result file...");
            var errorResult = JSON.stringify({ 
                status: "error", 
                command: command,
                message: error.toString(),
                line: error.line,
                fileName: error.fileName
            });
            var errorFile = new File(getResultFilePath());
            errorFile.encoding = "UTF-8";
            if (errorFile.open("w")) {
                errorFile.write(errorResult);
                errorFile.close();
                logToPanel("Successfully wrote ERROR to result file.");
            } else {
                 logToPanel("CRITICAL ERROR: Failed to open result file to write error!");
            }
        } catch (writeError) {
             logToPanel("CRITICAL ERROR: Failed to write error to result file: " + writeError.toString());
        }
        
        // Update command file status even after error
        logToPanel("Updating command status to error...");
        updateCommandStatus("error");
        logToPanel("Command status updated to error.");
    }
}

// Update command file status
function updateCommandStatus(status) {
    try {
        var commandFile = new File(getCommandFilePath());
        if (commandFile.exists) {
            commandFile.open("r");
            var content = commandFile.read();
            commandFile.close();
            
            if (content) {
                var commandData = JSON.parse(content);
                commandData.status = status;
                
                commandFile.open("w");
                commandFile.write(JSON.stringify(commandData, null, 2));
                commandFile.close();
            }
        }
    } catch (e) {
        logToPanel("Error updating command status: " + e.toString());
    }
}

// Log message to panel
function logToPanel(message) {
    var timestamp = new Date().toLocaleTimeString();
    logText.text = timestamp + ": " + message + "\n" + logText.text;
}

// Check for new commands
function checkForCommands() {
    if (!autoRunCheckbox.value || isChecking) return;
    
    isChecking = true;
    
    try {
        var commandFile = new File(getCommandFilePath());
        if (commandFile.exists) {
            commandFile.open("r");
            var content = commandFile.read();
            commandFile.close();
            
            if (content) {
                var commandData = (typeof JSON !== "undefined" && JSON.parse)
                    ? JSON.parse(content)
                    : eval("(" + content + ")");
                
                // Only execute pending commands
                if (commandData.status === "pending") {
                    // Update status to running
                    updateCommandStatus("running");
                    
                    // Execute the command
                    executeCommand(commandData.command, commandData.args || {});
                }
            }
        }
    } catch (e) {
        logToPanel("Error checking for commands: " + e.toString());
    }
    
    isChecking = false;
}

// Set up timer to check for commands (register on $.global so scheduleTask finds it from ScriptUI scope)
function startCommandChecker() {
    if ($.global.__aeMcpTaskId) {
        try { app.cancelTask($.global.__aeMcpTaskId); } catch (e) {}
    }
    $.global.__aeMcpCheckForCommands = checkForCommands;
    $.global.__aeMcpTaskId = app.scheduleTask(
        "if (typeof __aeMcpCheckForCommands === 'function') { __aeMcpCheckForCommands(); }",
        checkInterval,
        true
    );
}

panel.onClose = function() {
    if ($.global.__aeMcpTaskId) {
        try { app.cancelTask($.global.__aeMcpTaskId); } catch (e) {}
        $.global.__aeMcpTaskId = null;
    }
};

// Add manual check button
var checkButton = panel.add("button", undefined, "Check for Commands Now");
checkButton.onClick = function() {
    logToPanel("Manually checking for commands");
    checkForCommands();
};

// Log startup
logToPanel("MCP Bridge Auto started");
logToPanel("Command file: " + getCommandFilePath());
statusText.text = "Ready - Auto-run is " + (autoRunCheckbox.value ? "ON" : "OFF");

// Start the command checker
startCommandChecker();

// Show the panel
panel.center();
panel.show();

