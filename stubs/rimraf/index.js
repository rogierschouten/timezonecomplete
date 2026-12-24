// karma needs rimraf 3, which is deprecated. package.json overrides it with this stub.
var fs = require("node:fs");

module.exports = function rimraf(path, done) {
	fs.rm(path, { recursive: true, force: true }, done);
};
