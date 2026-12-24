# Migrating from timezonecomplete to Temporal

[Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) is the date/time API that is built into newer JavaScript environments. It covers most of what timezonecomplete does. This guide shows how to replace timezonecomplete with Temporal in existing code.

## Should you migrate?

Temporal is a good choice for new code. For existing code, consider these points first.

**Temporal does not have:**

* `Period`, i.e. repeating intervals. You need [your own function](#periods) for that.
* Format strings like `dd-MM-yyyy`, for formatting and for parsing. There is only ISO 8601 and [locale-dependent formatting](#formatting-and-parsing).
* Conversion from and to Excel dates.

**Limitations of Temporal**, which also apply to timezonecomplete version 6:

* It needs Node.JS 26, Chrome or Edge 144, Firefox 139 or Safari 27.3, or newer. Otherwise, you need a polyfill such as [temporal-polyfill](https://www.npmjs.com/package/temporal-polyfill).
* The time zone rules come from the JavaScript environment. You can only update them by updating Node.JS or the browser.

## Migrate step by step

You do not have to change everything at once. As of version 5.17, timezonecomplete can convert from and to Temporal, so you can migrate one part of your code at a time and convert at the borders:

```javascript
const tc = require("timezonecomplete");

const d = new tc.DateTime("2026-07-01T12:00:00 Europe/Amsterdam");
const z = d.toTemporal(); // Temporal.ZonedDateTime
const back = tc.DateTime.fromTemporal(z); // tc.DateTime

const duration = tc.hours(1.5).toTemporal(); // Temporal.Duration
const durationBack = tc.Duration.fromTemporal(duration); // tc.Duration
```

See [the overview](./OVERVIEW.md#temporal) for the details of these functions.

A good order is:

1. Convert your utility functions and the code that has tests.
2. Replace the strings that you store or send. See [Strings](#strings).
3. Replace periods and format strings last, because these need the most work.

## Which class to use

`tc.DateTime` is one class for different purposes. Temporal has a separate class for each:

| You have | Use |
|---|---|
| A `DateTime` with an IANA time zone or a fixed offset | `Temporal.ZonedDateTime` |
| A `DateTime` without time zone | `Temporal.PlainDateTime` |
| A `DateTime` without time zone, used only for the date | `Temporal.PlainDate` |
| A `DateTime` in UTC, used as a timestamp | `Temporal.Instant` |
| `Duration` | `Temporal.Duration` |
| `TimeZone` | A string, e.g. `"Europe/Amsterdam"` |
| `Period` | [Your own function](#periods) |

## Watch out for these differences

These do not give an error, but a different result:

| | timezonecomplete | Temporal |
|---|---|---|
| Sunday | `weekDay()` is `0` | `dayOfWeek` is `7`. The other days are the same |
| January 1st | `dayOfYear()` is `0` | `dayOfYear` is `1` |
| Adding one day | `add()` always adds 24 hours. `addLocal()` keeps the local time | `add({ days: 1 })` keeps the local time |
| Equality | `equals()` compares the moment in time | `equals()` also compares the time zone. Use `compare()` instead |
| Timestamp and zone | `new tc.DateTime(millis, zone)` takes the milliseconds as local time in that zone | `toZonedDateTimeISO(zone)` takes them as UTC |
| Fields that are out of range | Error | `from({ month: 2, day: 31 })` gives the last day of the month. Add `{ overflow: "reject" }` to get an error |
| Precision | Milliseconds | Nanoseconds |

Also, `<` and `>` throw an error for Temporal objects.

## DateTime

The examples use `d` and `other` for a `DateTime` in the zone Europe/Amsterdam, and `z` and `zOther` for the same as `Temporal.ZonedDateTime`.

### Creating

| timezonecomplete | Temporal |
|---|---|
| `tc.now(tc.zone("Europe/Amsterdam"))` | `Temporal.Now.zonedDateTimeISO("Europe/Amsterdam")` |
| `tc.nowLocal()` | `Temporal.Now.zonedDateTimeISO()` |
| `tc.nowUtc()` | `Temporal.Now.instant()` |
| `new tc.DateTime(2026, 7, 1, 12, 0, 0, 0)` | `new Temporal.PlainDateTime(2026, 7, 1, 12)` |
| `new tc.DateTime(2026, 7, 1, 12, 0, 0, 0, tc.zone("Europe/Amsterdam"))` | `new Temporal.PlainDateTime(2026, 7, 1, 12).toZonedDateTime("Europe/Amsterdam")` |
| `new tc.DateTime("2026-07-01T12:00:00")` | `Temporal.PlainDateTime.from("2026-07-01T12:00:00")` |
| `new tc.DateTime("2026-07-01T12:00:00 Europe/Amsterdam")` | `Temporal.ZonedDateTime.from("2026-07-01T12:00:00[Europe/Amsterdam]")` |
| `new tc.DateTime("2026-07-01T12:00:00+02:00")` | `Temporal.ZonedDateTime.from("2026-07-01T12:00:00[+02:00]")` |
| `new tc.DateTime(1782900000000, tc.utc())` | `Temporal.Instant.fromEpochMilliseconds(1782900000000).toZonedDateTimeISO("UTC")` |

If a local time does not exist because the clock goes forward, both move it forward. If it occurs twice, both use the first one. With Temporal, you can change this with the `disambiguation` option.

### Reading

| timezonecomplete | Temporal |
|---|---|
| `d.year()`, `d.month()`, `d.day()` | `z.year`, `z.month`, `z.day` |
| `d.hour()`, `d.minute()`, `d.second()`, `d.millisecond()` | `z.hour`, `z.minute`, `z.second`, `z.millisecond` |
| `d.weekDay()` | `z.dayOfWeek % 7` |
| `d.weekNumber()` | `z.weekOfYear` |
| `d.dayOfYear()` | `z.dayOfYear - 1` |
| `d.utcHour()` and the other UTC functions | `z.withTimeZone("UTC").hour` |
| `d.unixUtcMillis()` | `z.epochMilliseconds` |
| `d.offset()` | `z.offsetNanoseconds / 6e10` |
| `d.zone().name()` | `z.timeZoneId` |
| `tc.daysInMonth(d.year(), d.month())` | `z.daysInMonth` |
| `tc.isLeapYear(d.year())` | `z.inLeapYear` |

### Converting

| timezonecomplete | Temporal |
|---|---|
| `d.toZone(tc.zone("Asia/Tokyo"))` | `z.withTimeZone("Asia/Tokyo")` |
| `d.toZone(null)` | `z.toPlainDateTime()` |
| `d.withZone(tc.zone("Asia/Tokyo"))` | `z.toPlainDateTime().toZonedDateTime("Asia/Tokyo")` |
| `d.startOfDay()` | `z.startOfDay()` |
| `d.startOfMonth()` | `z.with({ day: 1 }).startOfDay()` |
| `d.startOfYear()` | `z.with({ month: 1, day: 1 }).startOfDay()` |
| `d.toExcel()` | `(z.epochMilliseconds + z.offsetNanoseconds / 1e6) / 86400000 + 25569` |

Note that `convert()` changes the `DateTime` itself. Temporal objects never change, so use the return value.

### Comparing

| timezonecomplete | Temporal |
|---|---|
| `d.equals(other)` | `Temporal.ZonedDateTime.compare(z, zOther) === 0` |
| `d.identical(other)` | `z.equals(zOther)` |
| `d.lessThan(other)` or `d < other` | `Temporal.ZonedDateTime.compare(z, zOther) < 0` |
| `d.greaterEqual(other)` or `d >= other` | `Temporal.ZonedDateTime.compare(z, zOther) >= 0` |
| `tc.min(d, other)` | `Temporal.ZonedDateTime.compare(z, zOther) <= 0 ? z : zOther` |

To sort an array, use `array.sort(Temporal.ZonedDateTime.compare)`.

### Calculating

| timezonecomplete | Temporal |
|---|---|
| `d.addLocal(tc.days(1))`, also for weeks, months and years | `z.add({ days: 1 })` |
| `d.add(tc.hours(1))`, also for smaller units | `z.add({ hours: 1 })` |
| `d.add(tc.days(1))` | `z.add({ hours: 24 })` |
| `d.add(tc.months(1))` | `z.withTimeZone("UTC").add({ months: 1 }).withTimeZone(z.timeZoneId)` |
| `d.addLocal(tc.hours(1))` | `z.toPlainDateTime().add({ hours: 1 }).toZonedDateTime(z.timeZoneId)` |
| `d.diff(other).milliseconds()` | `z.epochMilliseconds - zOther.epochMilliseconds` |
| `d.diff(other).hours()` | `z.since(zOther).total("hours")` |

`subLocal()` differs in one case: if the result is a local time that does not exist, it goes back instead of forward. If that matters to you, use the `disambiguation` option:

```javascript
z.toPlainDateTime().subtract({ days: 1 }).toZonedDateTime(z.timeZoneId, { disambiguation: "earlier" });
```

With Temporal, you can also get a difference in several units:

```javascript
const from = Temporal.PlainDate.from("2026-01-15");
const to = Temporal.PlainDate.from("2026-07-01");
from.until(to, { largestUnit: "months" }).toString(); // P5M16D
```

## Duration

A `tc.Duration` has one unit and an amount that can be fractional. A `Temporal.Duration` has several units, and each has a whole amount. It does not convert one unit to another by itself: 90 minutes stays 90 minutes.

| timezonecomplete | Temporal |
|---|---|
| `tc.hours(2)` | `Temporal.Duration.from({ hours: 2 })` |
| `tc.hours(1.5)` | `Temporal.Duration.from({ hours: 1, minutes: 30 })` |
| `tc.minutes(90).hours()` | `Temporal.Duration.from({ minutes: 90 }).total("hours")` |
| `tc.minutes(90).wholeHours()` | `Temporal.Duration.from({ minutes: 90 }).round({ largestUnit: "hours" }).hours` |
| `tc.minutes(90).minute()` | `Temporal.Duration.from({ minutes: 90 }).round({ largestUnit: "hours" }).minutes` |
| `tc.hours(2).add(tc.minutes(5))` | `Temporal.Duration.from({ hours: 2 }).add({ minutes: 5 })` |
| `tc.hours(2).multiply(3)` | `Temporal.Duration.from({ hours: 2 * 3 })` |
| `tc.hours(2).lessThan(tc.minutes(5))` | `Temporal.Duration.compare({ hours: 2 }, { minutes: 5 }) < 0` |
| `tc.hours(-2).abs()` | `Temporal.Duration.from({ hours: -2 }).abs()` |

timezonecomplete counts a month as 30 days if you convert it to a smaller unit. Temporal wants to know which month you mean:

```javascript
Temporal.Duration.from({ months: 1 }).total({ unit: "days", relativeTo: "2026-02-01" }); // 28
```

## TimeZone

Temporal uses strings for time zones. These replace the functions of `TimeZone`:

| timezonecomplete | Temporal |
|---|---|
| `tc.zone("Europe/Amsterdam")` | `"Europe/Amsterdam"` |
| `tc.zone(90)` | `"+01:30"` |
| `tc.utc()` | `"UTC"` |
| `tc.local()` | `Temporal.Now.zonedDateTimeISO().timeZoneId` |
| `d.zone().offsetForUtc(d.year(), d.month(), d.day())` | `new Temporal.PlainDateTime(z.year, z.month, z.day).toZonedDateTime("UTC").withTimeZone(z.timeZoneId).offsetNanoseconds / 6e10` |
| `d.zoneAbbreviation()` | `new Intl.DateTimeFormat("en-GB", { timeZone: z.timeZoneId, timeZoneName: "short" }).formatToParts(z.epochMilliseconds).find((part) => part.type === "timeZoneName").value` |

The abbreviations depend on the locale. For example, `en-GB` has `CEST` but `en-US` has `GMT+2` for the same time.

`localtime` has no equivalent. If you keep an object with the local time zone, it keeps the zone that the computer had when you created the object.

To find the next Daylight Saving Time change, use `z.getTimeZoneTransition("next")`.

## Strings

The string formats with a time zone name are different, and neither library can read the other one:

| | Example |
|---|---|
| `tc.DateTime#toString()` | `2026-07-01T12:00:00.000 Europe/Amsterdam` |
| `Temporal.ZonedDateTime#toString()` | `2026-07-01T12:00:00+02:00[Europe/Amsterdam]` |

Strings without a time zone name are the same: `2026-07-01T12:00:00.000`. To convert stored strings:

```javascript
new tc.DateTime("2026-07-01T12:00:00.000 Europe/Amsterdam").toTemporal().toString(); // 2026-07-01T12:00:00+02:00[Europe/Amsterdam]
```

Durations are also different. `tc.Duration#toString()` gives e.g. `90 minutes` and `Temporal.Duration#toString()` gives `PT90M`. Use `toTemporal()` to convert these as well.

## Formatting and parsing

Temporal does not have format strings. If the output is for people, use a format that fits their locale:

```javascript
z.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" }); // 1 July 2026 at 12:00
```

If the output is for a computer, use the ISO 8601 format:

| timezonecomplete | Temporal |
|---|---|
| `d.format("yyyy-MM-dd")` | `z.toPlainDate().toString()` |
| `d.format("HH:mm")` | `z.toPlainTime().toString({ smallestUnit: "minute" })` |
| `d.format("yyyy-MM-dd'T'HH:mm:ss")` | `z.toPlainDateTime().toString({ smallestUnit: "second" })` |
| `d.format("yyyy-MM-dd'T'HH:mm:ssXXX")` | `z.toString({ smallestUnit: "second", timeZoneName: "never" })` |

For any other fixed format, build the string yourself:

```javascript
const pad = (n) => String(n).padStart(2, "0");
`${pad(z.day)}-${pad(z.month)}-${z.year}`; // 01-07-2026
```

For parsing, use a regular expression and pass the parts to Temporal:

```javascript
const match = /^(\d+)-(\d+)-(\d+)$/.exec("31-12-2026");
const [day, month, year] = match.slice(1).map(Number);
Temporal.PlainDate.from({ day, month, year }, { overflow: "reject" }).toString(); // 2026-12-31
```

If you use many format strings, it is easier to keep timezonecomplete for that part of your code and convert with `fromTemporal()`.

## Periods

This function replaces `Period#findFirst()`. It returns the first occurrence after a given time:

```javascript
/**
 * @param reference Temporal.ZonedDateTime on which the period starts
 * @param amount e.g. 2 for "every 2 weeks"
 * @param unit "minutes", "hours", "days", "weeks", "months" or "years"
 * @param after Temporal.ZonedDateTime
 */
function findFirst(reference, amount, unit, after) {
	// always calculate from the reference date, so that a monthly period on the 31st does not stay on the 28th after February
	const occurrence = (n) => reference.add({ [unit]: n * amount });
	const elapsed = reference.until(after.withTimeZone(reference.timeZoneId), { largestUnit: unit })[unit];
	let n = Math.floor(elapsed / amount) - 1;
	while (Temporal.ZonedDateTime.compare(occurrence(n), after) <= 0) {
		n++;
	}
	return occurrence(n);
}

const reference = Temporal.ZonedDateTime.from("2026-01-01T08:05[Europe/Amsterdam]");
const after = Temporal.ZonedDateTime.from("2026-07-01T12:00[Europe/Amsterdam]");
findFirst(reference, 1, "days", after).toString(); // 2026-07-02T08:05:00+02:00[Europe/Amsterdam]
```

It works like this:

| Unit | Same as | Meaning |
|---|---|---|
| `days`, `weeks`, `months`, `years` | `PeriodDst.RegularLocalTime` | Always at the same local time |
| `minutes`, `hours` | `PeriodDst.RegularIntervals` | Always the same amount of time in between |

For the other combinations:

* Days with `RegularIntervals`: use hours, e.g. 24 hours instead of 1 day.
* Hours or minutes with `RegularLocalTime`: these start again at the reference time each day. Find the last daily occurrence first, and add the hours to that.

## Tests

If you use `DateTime.timeSource` to set the time in your tests, note that Temporal has no such function. Pass the current time as a parameter, or use a test library that can fake `Temporal.Now`.
