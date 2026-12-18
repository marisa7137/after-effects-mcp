// captureFramesBatch.jsx
// Standalone reusable script: batch export PNG snapshots of a composition at explicit timestamps
// or across a time range at a target FPS, with optional maxWidth downscaling for fast QA review.

function captureFramesBatch(args) {
    var tmpComp = null;
    try {
        args = args || {};
        var comp = null;
        if (args.compIndex !== undefined) comp = app.project.item(parseInt(args.compIndex, 10));
        else if (args.compName) {
            for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof CompItem && app.project.item(i).name === args.compName) { comp = app.project.item(i); break; }
        }
        if (!comp && app.project.activeItem instanceof CompItem) comp = app.project.activeItem;
        if (!comp) throw new Error("Composition not found");

        var times = [];
        if (args.times && args.times.length > 0) {
            for (var tIdx = 0; tIdx < args.times.length; tIdx++) times.push(parseFloat(args.times[tIdx]));
        } else {
            var startT = (args.startTime !== undefined) ? parseFloat(args.startTime) : 0;
            var endT = (args.endTime !== undefined) ? parseFloat(args.endTime) : comp.duration;
            var sampleFps = (args.fps !== undefined && parseFloat(args.fps) > 0) ? parseFloat(args.fps) : 2;
            var step = 1.0 / sampleFps;
            for (var t = startT; t <= endT + 0.0001; t += step) {
                times.push(t);
                if (times.length >= 200) break;
            }
        }

        var outFolder = new Folder(args.outputDir ? String(args.outputDir).replace(/\\/g, "/") : (Folder.myDocuments.fsName.replace(/\\/g, "/") + "/ae-mcp-bridge/batch_" + new Date().getTime()));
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
            var ts = Math.max(0, Math.min(maxValidTime, times[k]));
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
        if (tmpComp) { try { tmpComp.remove(); } catch (e) {} }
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
    $.write(captureFramesBatch(args));
})();
