# Migrating from version 5 to version 6

Version 6 uses [Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal), the date/time API that is built into newer JavaScript environments, for everything that has to do with time zones. It no longer uses the `tzdata` module.

Most code works without changes. This guide first helps you decide whether to upgrade, and then lists what to change.

## Should you upgrade?

Stay on version 5 if one of these applies to you. Version 5 is supported until 2028.

* **You need to run on environments without Temporal**, and you cannot use a polyfill. See [the minimum versions](#1-check-your-javascript-environment).
* **You need the latest time zone rules, but you cannot keep your JavaScript environment up to date.** See [time zone data](#2-check-the-time-zone-data).
* **You use the time zone database directly** (`TzDatabase`), your own time zone data, standard offsets, or time zones "without DST". These are gone in version 6.

What you get in return: no time zone data to install, bundle or update, a smaller bundle, a faster start, and much faster calculations for time zones with Daylight Saving Time.

## Step by step

### 1. Check your JavaScript environment

You need one of these versions, or newer:

| Environment | Version |
|---|---|
| Node.JS | 26 |
| Chrome, Edge | 144 |
| Firefox | 139 |
| Safari (macOS, iOS) | 27.3 |
| Deno | 2.7 |
| Bun | 1.4 |

For older environments, install a polyfill such as [temporal-polyfill](https://www.npmjs.com/package/temporal-polyfill) or [@js-temporal/polyfill](https://www.npmjs.com/package/@js-temporal/polyfill). Make it global before you use any IANA time zone:

```javascript
if (!globalThis.Temporal) {
	globalThis.Temporal = require("temporal-polyfill").Temporal;
}
const tc = require("timezonecomplete");
```

Without Temporal, using an IANA time zone such as `Europe/Amsterdam` throws a `timezonecomplete.NotFound.Temporal` error. UTC, fixed offsets, `localtime` and unaware dates do work without it.

### 2. Check the time zone data

In version 5, the time zone rules came from the `tzdata` module and you could update them with `npm update`. In version 6, they come from the JavaScript environment:

* **You get new rules by updating Node.JS or the browser**, not by updating an NPM module.
* **Updates can take a while.** For example, Node.JS 26.15.1 of December 2026 still has the 2026a rules, while 2026f was available. As a result, it has the wrong time for e.g. `America/Vancouver`, `America/Edmonton` and `America/Winnipeg` from November 2026.
* **Different machines can give different answers**, e.g. your server and the browsers of your users. Store and exchange UTC times where you can.

In Node.JS, you can check the version of the rules:

```
node -p process.versions.tz
```

### 3. Remove the time zone data

* Uninstall `tzdata` and any `tzdata-*` modules, unless you use them for something else.
* Remove `TzDatabase.init()` calls. `TzDatabase` no longer exists, so these calls now fail.
* Remove the configuration that added the data to your browser bundle, e.g. the `ContextReplacementPlugin` for Webpack, or `.require('tzdata')` for Browserify.
* Remove `<script>` tags for the time zone data.

### 4. Replace time zones without DST

`tc.zone("Europe/Amsterdam", false)` and `"Europe/Amsterdam without DST"` are not supported anymore. They throw a `timezonecomplete.NotSupported.WithoutDst` error, so you do not silently get different times. In TypeScript, the second parameter gives a compiler error.

Use a fixed offset instead:

```javascript
// version 5: tc.zone("Europe/Amsterdam", false)
const zone = tc.zone("+01:00");
```

Also look for stored strings that end with `without DST`. Convert these before you upgrade: version 5 can still read them. For example, `d.toZone(tc.zone(d.offset()))` gives the same time with a fixed offset.

The suffix and the parameter are still accepted if they have no effect, e.g. for `Etc/GMT` or a fixed offset.

### 5. Replace removed functions

| Version 5 | Version 6 |
|---|---|
| `TimeZone#dst()` | Remove, it would always be `true` |
| `TimeZone#standardOffsetForUtc()`, `DateTime#standardOffsetDuration()` | No replacement: Temporal only has the total offset. Use `offsetForUtc()` or `offsetDuration()` if that is what you need |
| `TzDatabase.instance().zoneNames()` | `Intl.supportedValuesOf("timeZone")`. This has fewer names, because it leaves out most aliases such as `US/Eastern`. You can still use the aliases |
| `TzDatabase.instance().exists(name)` | Call `tc.zone(name)` and catch the `timezonecomplete.NotFound.Zone` error |
| `TzDatabase.instance().hasDst(name)` | `tc.zone(name).hasDst()` |
| `TzDatabase.instance().zoneIsUtc(name)` | `tc.zone(name).isUtc()` |
| `TzDatabase.instance().totalOffset(name, time)` | `tc.zone(name).offsetForUtc(time)`, in minutes. Convert a number to `new tc.TimeStruct(time)` first |
| `TzDatabase.instance().totalOffsetLocal(name, time)` | `tc.zone(name).offsetForZone(time)`, in minutes. Convert a number to `new tc.TimeStruct(time)` first |
| `TzDatabase.instance().normalizeLocal(name, time)` | `tc.zone(name).normalizeZoneTime(time)` |
| `TzDatabase.instance().abbreviation(name, time)` | `tc.zone(name).abbreviationForUtc(time)`. Convert a number to `new tc.TimeStruct(time)` first |
| `TzDatabase.instance().nextDstChange(name, time)` | See the example below |
| `RuleInfo`, `ZoneInfo`, `Transition`, `RuleType`, `AtType`, `OnType`, `ToType`, `isValidOffsetString()` and the other `TzDatabase` functions | No replacement. If you need the rules themselves, stay on version 5 |

To find the next offset change of a zone, use Temporal:

```javascript
const from = new tc.DateTime("2026-07-01T12:00:00 Europe/Amsterdam");
const next = from.toTemporal().getTimeZoneTransition("next"); // null if there is none
console.log(next.toString()); // 2026-10-25T02:00:00+01:00[Europe/Amsterdam]
console.log(next.epochMilliseconds); // 1792890000000
```

### 6. Check for changed results

* **Time zone abbreviations** (`zoneAbbreviation()`, `abbreviationForUtc()`, and the format patterns `z`, `zz`, `zzz` and `v`) now come from the JavaScript environment. Use them for display only.
	* Most are the same as before. Some less common ones are different, e.g. Moscow now has `UTC+0300` instead of `MSK`.
	* The abbreviation without DST is now a general one for some zones, e.g. `ET` instead of `EST` for New York.
	* If there is no abbreviation without DST, you get the zone name.
	* For all zones that are equal to UTC, you get `UTC`. This was `GMT` for some zones.
* **`TimeZone#hasDst()`** is now derived from the offset changes, because Temporal does not tell which offsets are DST. The answer is different for a few zones where the clock was only ever changed for a longer time, mostly during a war, e.g. `America/Puerto_Rico` and `Asia/Singapore`: these now return `false`.
	* A `Period` with `RegularLocalTime` and a unit of hours or smaller starts again each day, but only in zones that have DST. For the zones above, such a period no longer does that.
* **Historical times** can be different in some zones, mostly before 1970, because the version of the time zone data is different.
* **Zone names** are no longer case-sensitive: `tc.zone("europe/amsterdam")` gives `Europe/Amsterdam`.
* **Errors**: `timezonecomplete.InvalidTimeZoneData` does not occur anymore. `timezonecomplete.NotFound.Temporal` and `timezonecomplete.NotSupported.WithoutDst` are new.

## Using Temporal directly

You can convert dates and durations from and to Temporal objects with `toTemporal()` and `fromTemporal()`. If you want to move away from timezonecomplete completely, see [Migrating from timezonecomplete to Temporal](./MIGRATING-TO-TEMPORAL.md).
