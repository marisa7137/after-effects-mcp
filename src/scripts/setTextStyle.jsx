// setTextStyle.jsx
// Standalone reusable script: typography styling (tracking, leading, stroke, justification)
// and Source Text keyframe animation for lyrics, subtitles, and kinetic typography.

function _parseColorRgb(val) {
    if (typeof val === "string") {
        var h = val.replace(/^#/, "");
        if (h.length === 3) h = h.charAt(0)+h.charAt(0)+h.charAt(1)+h.charAt(1)+h.charAt(2)+h.charAt(2);
        return [parseInt(h.substring(0,2),16)/255, parseInt(h.substring(2,4),16)/255, parseInt(h.substring(4,6),16)/255];
    }
    if (val instanceof Array && val.length >= 3) {
        var r = parseFloat(val[0]), g = parseFloat(val[1]), b = parseFloat(val[2]);
        return (r > 1 || g > 1 || b > 1) ? [r/255, g/255, b/255] : [r, g, b];
    }
    return [1, 1, 1];
}

function setTextStyle(args) {
    try {
        args = args || {};
        var comp = null;
        if (args.compIndex !== undefined) comp = app.project.item(parseInt(args.compIndex, 10));
        else if (args.compName) {
            for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof CompItem && app.project.item(i).name === args.compName) { comp = app.project.item(i); break; }
        }
        if (!comp && app.project.activeItem instanceof CompItem) comp = app.project.activeItem;
        if (!comp) throw new Error("Composition not found");

        var layer = null;
        if (args.layerIndex !== undefined) layer = comp.layer(parseInt(args.layerIndex, 10));
        else if (args.layerName) {
            for (var l = 1; l <= comp.numLayers; l++) if (comp.layer(l).name === args.layerName) { layer = comp.layer(l); break; }
        }
        if (!layer || !(layer instanceof TextLayer)) throw new Error("Target TextLayer not found");

        var textProp = layer.property("ADBE Text Properties").property("ADBE Text Document");
        function applyDoc(td, cfg) {
            if (cfg.resetCharStyle) td.resetCharStyle();
            if (cfg.text !== undefined && cfg.text !== null) td.text = String(cfg.text);
            if (cfg.font) td.font = String(cfg.font);
            if (cfg.fontSize !== undefined) td.fontSize = parseFloat(cfg.fontSize);
            if (cfg.fillColor !== undefined) { td.applyFill = true; td.fillColor = _parseColorRgb(cfg.fillColor); }
            if (cfg.applyFill !== undefined) td.applyFill = !!cfg.applyFill;
            if (cfg.strokeColor !== undefined) { td.applyStroke = true; td.strokeColor = _parseColorRgb(cfg.strokeColor); }
            if (cfg.strokeWidth !== undefined) td.strokeWidth = parseFloat(cfg.strokeWidth);
            if (cfg.applyStroke !== undefined) td.applyStroke = !!cfg.applyStroke;
            if (cfg.tracking !== undefined) td.tracking = parseFloat(cfg.tracking);
            if (cfg.leading !== undefined) td.leading = parseFloat(cfg.leading);
            if (cfg.justification) {
                var j = String(cfg.justification).toLowerCase();
                if (j === "left") td.justification = ParagraphJustification.LEFT_JUSTIFY;
                else if (j === "center") td.justification = ParagraphJustification.CENTER_JUSTIFY;
                else if (j === "right") td.justification = ParagraphJustification.RIGHT_JUSTIFY;
            }
        }

        var baseDoc = textProp.value;
        applyDoc(baseDoc, args);
        textProp.setValue(baseDoc);

        var keyed = 0;
        if (args.keyframes && args.keyframes.length > 0) {
            for (var k = 0; k < args.keyframes.length; k++) {
                var kf = args.keyframes[k];
                var kDoc = textProp.value;
                applyDoc(kDoc, kf);
                textProp.setValueAtTime(parseFloat(kf.timeInSeconds), kDoc);
                keyed++;
            }
        }

        return JSON.stringify({ status: "success", layer: layer.name, keyframesApplied: keyed, numKeys: textProp.numKeys }, null, 2);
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
    $.write(setTextStyle(args));
})();
