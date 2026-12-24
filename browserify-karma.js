'use strict;'

var fs = require('node:fs');
var browserify  = require('browserify');
var browserifyBuiltins = require('browserify/lib/builtins');

fs.mkdirSync("./temp", { recursive: true });
var outfile = fs.createWriteStream('./temp/browser-test-bundle.js', { encoding: 'utf-8', flags: 'w'})

// browserify does not know the 'node:' prefix, so add prefixed names for its built-in modules
var builtins = {};
Object.keys(browserifyBuiltins).forEach(function (name) {
    builtins[name] = browserifyBuiltins[name];
    builtins['node:' + name] = browserifyBuiltins[name];
});

var testFiles = fs.readdirSync('./dist/test', { recursive: true })
    .filter(function (file) { return file.endsWith('.js'); })
    .sort()
    .map(function (file) { return './dist/test/' + file; });

browserify({
    entries: testFiles,
    builtins: builtins,
    extensions: ['.js', '.json'],
    debug: true
})
.require('tzdata/timezone-data.json', {expose: 'tzdata'})
.bundle()
.pipe(outfile);
