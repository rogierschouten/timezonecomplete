var fs = require("node:fs");

[
	"./dist",
	"./temp",
	"./doc/typedoc",
	"./examples/browser-amd-requirejs/timezonecomplete.js",
	"./examples/browser-stand-alone/timezonecomplete.js"
].forEach(function (path) {
	fs.rmSync(path, { recursive: true, force: true });
});
