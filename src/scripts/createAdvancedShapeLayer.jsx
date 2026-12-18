// createAdvancedShapeLayer.jsx
// Standalone reusable script: create multi-group vector Shape Layers with Bezier paths,
// stroke-only outlines, dashed strokes, Trim Paths, and per-group transforms.

function _parseColorRgb(val) {
    if (!val) return [1, 1, 1];
    if (typeof val === "string") {
        var h = val.replace(/^#/, "");
        if (h.length === 3) h = h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
        return [parseInt(h.substring(0,2),16)/255, parseInt(h.substring(2,4),16)/255, parseInt(h.substring(4,6),16)/255];
    }
    if (val instanceof Array && val.length >= 3) {
        var r = parseFloat(val[0]), g = parseFloat(val[1]), b = parseFloat(val[2]);
        return (r > 1 || g > 1 || b > 1) ? [r/255, g/255, b/255] : [r, g, b];
    }
    throw new Error("Color must be '#RRGGBB' or [r, g, b]");
}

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

function createAdvancedShapeLayer(args) {
    try {
        args = args || {};
        var comp = _resolveComp(args);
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
                if (gSpec.roundness !== undefined) rc.property("ADBE Vector Rect Roundness").setValue(parseFloat(gSpec.roundness));
            } else if (gType === "ellipse" || gType === "circle") {
                var el = gc.addProperty("ADBE Vector Shape - Ellipse");
                if (gSpec.size) el.property("ADBE Vector Ellipse Size").setValue(gSpec.size);
                if (gSpec.position) el.property("ADBE Vector Ellipse Position").setValue(gSpec.position);
            } else if (gType === "polygon" || gType === "star") {
                var st = gc.addProperty("ADBE Vector Shape - Star");
                st.property("ADBE Vector Star Type").setValue(gType === "star" ? 1 : 2);
                if (gSpec.points !== undefined) st.property("ADBE Vector Star Points").setValue(parseFloat(gSpec.points));
                if (gSpec.position) st.property("ADBE Vector Star Position").setValue(gSpec.position);
                if (gSpec.outerRadius !== undefined) st.property("ADBE Vector Star Outer Radius").setValue(parseFloat(gSpec.outerRadius));
                else if (gSpec.size) st.property("ADBE Vector Star Outer Radius").setValue(parseFloat(gSpec.size[0]) / 2);
                if (gType === "star" && gSpec.innerRadius !== undefined) st.property("ADBE Vector Star Inner Radius").setValue(parseFloat(gSpec.innerRadius));
            } else if (gType === "path") {
                var pg = gc.addProperty("ADBE Vector Shape - Group");
                var sh = new Shape();
                sh.vertices = gSpec.vertices;
                if (gSpec.inTangents) sh.inTangents = gSpec.inTangents;
                if (gSpec.outTangents) sh.outTangents = gSpec.outTangents;
                sh.closed = (gSpec.closed !== undefined) ? !!gSpec.closed : true;
                pg.property("ADBE Vector Shape").setValue(sh);
            } else {
                throw new Error("Unsupported shape group type: " + gType);
            }

            if (gSpec.stroke && gSpec.stroke.width > 0) {
                var strokeProp = gc.addProperty("ADBE Vector Graphic - Stroke");
                strokeProp.property("ADBE Vector Stroke Color").setValue(_parseColorRgb(gSpec.stroke.color || "#FFFFFF"));
                strokeProp.property("ADBE Vector Stroke Width").setValue(parseFloat(gSpec.stroke.width));
                if (gSpec.stroke.opacity !== undefined) strokeProp.property("ADBE Vector Stroke Opacity").setValue(parseFloat(gSpec.stroke.opacity));
                if (gSpec.stroke.lineCap) {
                    var lcMap = { "butt": 1, "round": 2, "projecting": 3 };
                    if (lcMap[gSpec.stroke.lineCap]) strokeProp.property("ADBE Vector Stroke Line Cap").setValue(lcMap[gSpec.stroke.lineCap]);
                }
                if (gSpec.stroke.lineJoin) {
                    var ljMap = { "miter": 1, "round": 2, "bevel": 3 };
                    if (ljMap[gSpec.stroke.lineJoin]) strokeProp.property("ADBE Vector Stroke Line Join").setValue(ljMap[gSpec.stroke.lineJoin]);
                }
                if (gSpec.stroke.dashes && gSpec.stroke.dashes.length > 0) {
                    var dashesGroup = strokeProp.property("ADBE Vector Stroke Dashes");
                    var names = ["ADBE Vector Stroke Dash 1","ADBE Vector Stroke Gap 1","ADBE Vector Stroke Dash 2","ADBE Vector Stroke Gap 2","ADBE Vector Stroke Dash 3","ADBE Vector Stroke Gap 3"];
                    for (var di = 0; di < Math.min(gSpec.stroke.dashes.length, names.length); di++) {
                        dashesGroup.addProperty(names[di]).setValue(parseFloat(gSpec.stroke.dashes[di]));
                    }
                    if (gSpec.stroke.dashOffset !== undefined) dashesGroup.addProperty("ADBE Vector Stroke Offset").setValue(parseFloat(gSpec.stroke.dashOffset));
                }
            }

            if (gSpec.fill) {
                var fillProp = gc.addProperty("ADBE Vector Graphic - Fill");
                fillProp.property("ADBE Vector Fill Color").setValue(_parseColorRgb(gSpec.fill.color || "#FFFFFF"));
                if (gSpec.fill.opacity !== undefined) fillProp.property("ADBE Vector Fill Opacity").setValue(parseFloat(gSpec.fill.opacity));
            }

            if (gSpec.trimPaths) {
                var tr = gc.addProperty("ADBE Vector Filter - Trim");
                if (gSpec.trimPaths.start !== undefined) tr.property("ADBE Vector Trim Start").setValue(parseFloat(gSpec.trimPaths.start));
                if (gSpec.trimPaths.end !== undefined) tr.property("ADBE Vector Trim End").setValue(parseFloat(gSpec.trimPaths.end));
                if (gSpec.trimPaths.offset !== undefined) tr.property("ADBE Vector Trim Offset").setValue(parseFloat(gSpec.trimPaths.offset));
            }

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

        if (args.threeDLayer !== undefined) sl.threeDLayer = !!args.threeDLayer;
        var lTr = sl.property("ADBE Transform Group");
        if (args.anchorPoint) lTr.property("ADBE Anchor Point").setValue(args.anchorPoint);
        if (args.position) lTr.property("ADBE Position").setValue(args.position);
        if (args.scale) lTr.property("ADBE Scale").setValue(args.scale);
        if (args.rotation !== undefined) lTr.property("ADBE Rotate Z").setValue(parseFloat(args.rotation));
        if (args.opacity !== undefined) lTr.property("ADBE Opacity").setValue(parseFloat(args.opacity));
        if (args.motionBlur !== undefined) sl.motionBlur = !!args.motionBlur;
        if (args.startTime !== undefined) sl.startTime = parseFloat(args.startTime);
        if (args.inPoint !== undefined) sl.inPoint = parseFloat(args.inPoint);
        if (args.outPoint !== undefined) sl.outPoint = parseFloat(args.outPoint);
        else if (args.duration !== undefined && parseFloat(args.duration) > 0) sl.outPoint = sl.inPoint + parseFloat(args.duration);

        return JSON.stringify({
            status: "success",
            composition: comp.name,
            layer: { name: sl.name, index: sl.index, inPoint: sl.inPoint, outPoint: sl.outPoint, groups: createdGroups }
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
    $.write(createAdvancedShapeLayer(args));
})();
