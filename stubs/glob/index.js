// karma and browserify need glob 7, which is deprecated and depends on the deprecated 'inflight' package.
// package.json overrides it with this stub. It only has what karma needs to find its files: a synchronous 'Glob' class.
// The browserify command line also uses glob, but we only use the browserify API.
// Needs Node.JS 22 or newer, but only for running karma.
var fs = require("node:fs");
var path = require("node:path");

function Glob(pattern, options) {
	var found = [];
	var statCache = {};
	fs.globSync(pattern, { cwd: options.cwd }).forEach(function (match) {
		var file = path.resolve(options.cwd, match);
		var stat = fs.statSync(file);
		if (!options.nodir || !stat.isDirectory()) {
			found.push(file);
			statCache[file] = stat;
		}
	});
	this.found = found.sort();
	this.statCache = statCache;
}

module.exports = { Glob: Glob };
