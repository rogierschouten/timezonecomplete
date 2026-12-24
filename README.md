# TimezoneComplete

## What's new in version 6

Version 6 uses [Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal), the date/time API that is built into newer JavaScript environments, for its time zone calculations. This means:

* **No time zone data to install.** The `tzdata` modules are no longer needed, and there is nothing to configure for browser bundles.
* **Much faster** for time zones with Daylight Saving Time: for example, converting from UTC to Europe/Amsterdam is about 40 times faster.
* **Some functions are gone**: `TzDatabase`, standard offsets, and time zones "without DST".

Please check these limitations before you upgrade:

* **You need a recent JavaScript environment**: Node.JS 26, Chrome or Edge 144, Firefox 139, Safari 27.3, Deno 2.7 or Bun 1.4, or newer. For older versions, you need a [polyfill](#polyfill).
* **The time zone rules are as old as your JavaScript environment.** They come with Node.JS or the browser, and you can only update them by updating that. This can take a while: Node.JS 26.15.1 of December 2026 still has the 2026a rules, although 2026f was available. For example, it has the wrong time for Vancouver from November 2026. Use `node -p process.versions.tz` to see which version you have.
* **Different environments can give different answers**, for example your server and the browsers of your users, if they have different versions of the time zone rules.

**If this is a problem for you, stay on version 5.** It has its own time zone data that you can update separately, and it also works in older environments. Version 5 will continue to be supported until April 2028. Install it with `npm install timezonecomplete@5`.

Migration guides:

* [Migrating from version 5 to version 6](./doc/MIGRATING-V5-TO-V6.md)
* [Migrating from timezonecomplete to Temporal](./doc/MIGRATING-TO-TEMPORAL.md), if you want to use Temporal directly instead of timezonecomplete

## Synopsis

TimezoneComplete is a library of date/time utilities, all of which are aware of time zones and daylight saving time. It provides for calculating with Durations (amount of UTC milliseconds) and with Periods (regular intervals in some timezone's time, which might be irregular in UTC). It has aware DateTimes (with timezone) and unaware DateTimes (without timezone) and you are prevented from mixing the two in calculations.


## Difference with timezone-js, Moment.js and other Date libraries

Other libraries are great, we had different requirements. The main thing for us was that calculations should be stable and predictable, especially around DST change moments.
At the time we started this, none of the other libraries showed this level of predictability.

Try for example to convert some edge case timestamps back and forth between local and UTC or keep adding one hour to a timestamp through daylight saving time changes.

* Consistent behaviour across platforms and with different TZ environment variable settings, given the same version of the time zone rules
* Correct time zone conversions back and forth
* Correct Daylight Saving Time handling with predictable behavior for non-existing hours during DST changes
* Feature-rich:
  * **DateTime** class with or without time zone
  * **Durations** with units
  * **Calculating** with dates and durations across time zones
  * **Periods** with regular UTC or regular local time repetition
  * **Utility functions** for determining leap years, determining the last Monday of the month etc.
  * **Formatting and parsing** of dates using [LDML format strings](./doc/LDML.md)
  * **Conversion** from and to the standard JavaScript [Temporal](./doc/OVERVIEW.md#temporal) objects
  * Ability to use with Node.JS as well as in a browser (CommonJS, AMD)
* Good test coverage
* Under active development by a company who have an interest in keeping it up to date
* Timezonecomplete is written in TypeScript and typings are included


## Documentation

* [Overview of features](./doc/OVERVIEW.md)
* [API Reference](https://rawcdn.githack.com/rogierschouten/timezonecomplete/master/doc/typedoc/index.html)
* [Formatting and Parsing](./doc/LDML.md)
* [Changelog](./doc/CHANGELOG.md)
* [Migrating from version 5 to version 6](./doc/MIGRATING-V5-TO-V6.md)
* [Migrating from timezonecomplete to Temporal](./doc/MIGRATING-TO-TEMPORAL.md)
* [Upgrade instructions for older versions](./doc/UPGRADING.md)
* [FAQ](./doc/FAQ.md)

## Usage

Install using:
```
npm install timezonecomplete
```

Then require the timezonecomplete module in your code:

```javascript
var tc = require("timezonecomplete");
```

This works in Node.JS, and in browsers if you use a bundler such as Webpack or Browserify.

### Polyfill

If your JavaScript environment does not have Temporal, install a polyfill such as [temporal-polyfill](https://www.npmjs.com/package/temporal-polyfill). Make it global before you use any time zones:

```javascript
if (!globalThis.Temporal) {
    globalThis.Temporal = require("temporal-polyfill").Temporal;
}
```

Without Temporal, you get a `timezonecomplete.NotFound.Temporal` error when you use an IANA time zone such as Europe/Amsterdam. UTC, fixed offsets, local time and dates without a time zone do work.

### Browser, stand-alone

Timezonecomplete comes with a [bundle](./dist/timezonecomplete.js) and a [minified bundle](./dist/timezonecomplete.min.js). Both are UMD (isomorphic) modules.

You can find examples of using timezonecomplete in a browser in the [examples](https://github.com/rogierschouten/timezonecomplete/tree/master/examples) directory, both using Require.JS and ambient.

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Timezonecomplete Browser Example</title>
  <script src="./timezonecomplete.min.js"></script>
  <script>
    function doIt() {
      var utc = tc.nowUtc();
      var local = utc.toZone(tc.zone('localtime'));
      var diff = local.toZone(null).diff(utc.toZone(null));
      var hourDiff = tc.hours(diff.hours());
      document.getElementById('diff').textContent = hourDiff.toString();
    }
  </script>
</head>
<body onLoad="doIt()">
  <p>
    The difference between local time and UTC is:&nbsp;
    <span id="diff"></div>
  </p>
</body>
</html>
```

## License

MIT

