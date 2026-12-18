// listInstalledEffects.jsx
// Standalone reusable script: query After Effects version, UI locale, and installed effects
// (internal matchName + localized displayName) with optional search and third-party filtering.

function listInstalledEffects(args) {
    try {
        args = args || {};
        var query = args.query ? String(args.query).toLowerCase() : "";
        var thirdPartyOnly = !!args.thirdPartyOnly;
        var limit = (args.limit !== undefined && args.limit !== null) ? parseInt(args.limit, 10) : 100;
        if (limit < 0) limit = 0;

        var matched = [];
        for (var i = 0; i < app.effects.length; i++) {
            var ef = app.effects[i];
            var mn = ef.matchName || "";
            var dn = ef.displayName || "";
            var cat = ef.category || "";
            if (thirdPartyOnly && (mn.indexOf("ADBE ") === 0 || mn.indexOf("CC ") === 0 || mn.indexOf("CS ") === 0)) continue;
            if (query && (mn + " " + dn + " " + cat).toLowerCase().indexOf(query) === -1) continue;
            matched.push({ matchName: mn, displayName: dn, category: cat });
            if (limit > 0 && matched.length >= limit) break;
        }

        return JSON.stringify({
            status: "success",
            environment: { version: app.version, isoLanguage: app.isoLanguage, totalInstalledEffects: app.effects.length },
            returnedCount: matched.length,
            effects: matched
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
    $.write(listInstalledEffects(args));
})();
