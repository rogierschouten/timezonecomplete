/**
 * Tests for the conversion from/to the standard JavaScript Temporal API
 */

"use strict";

import sourcemapsupport = require("source-map-support");
// Enable source-map support for backtraces. Causes TS files & linenumbers to show up in them.
sourcemapsupport.install({ handleUncaughtExceptions: false });

import { expect } from "chai";

import {
	DateFunctions, DateTime, days, Duration, hours, milliseconds, minutes, months, Period, seconds, TimeUnit, TimeZone, years
} from "../lib/index";

const temporal: any = (globalThis as any).Temporal;

function errorName(cb: () => any): string | undefined {
	try {
		cb();
	} catch (e: any) {
		return e.name;
	}
	return undefined;
}

/**
 * Run `cb` with another value for the global Temporal object
 */
function withGlobalTemporal(value: any, cb: () => void): void {
	const original = Object.getOwnPropertyDescriptor(globalThis, "Temporal");
	Object.defineProperty(globalThis, "Temporal", { configurable: true, value, writable: true });
	try {
		cb();
	} finally {
		if (original) {
			Object.defineProperty(globalThis, "Temporal", original);
		} else {
			delete (globalThis as any).Temporal;
		}
	}
}

describe("Temporal conversion without Temporal support", (): void => {
	it("toTemporal() should throw a clear error", (): void => {
		withGlobalTemporal(undefined, (): void => {
			expect(errorName(() => new DateTime("2026-07-01T12:00:00").toTemporal())).to.equal("timezonecomplete.NotFound.Temporal");
			expect(errorName(() => new DateTime("2026-07-01T12:00:00 UTC").toTemporal())).to.equal("timezonecomplete.NotFound.Temporal");
			expect(errorName(() => hours(1).toTemporal())).to.equal("timezonecomplete.NotFound.Temporal");
		});
	});
	it("toTemporal() should pick up a polyfill that is installed later", (): void => {
		const polyfill = { Duration: { from: (fields: any): any => ({ polyfilled: fields }) } };
		withGlobalTemporal(polyfill, (): void => {
			expect(hours(2).toTemporal()).to.deep.equal({ polyfilled: { hours: 2 } });
		});
	});
	it("fromTemporal() should not need a global Temporal object for UTC, offsets and unaware dates", (): void => {
		const zoned = (timeZoneId: string): any => ({ epochMilliseconds: Date.UTC(2026, 6, 1, 10), timeZoneId });
		const plain = temporal.PlainDateTime.from("2026-07-01T12:00");
		withGlobalTemporal(undefined, (): void => {
			expect(DateTime.fromTemporal(zoned("UTC")).toString()).to.equal("2026-07-01T10:00:00.000 UTC");
			expect(DateTime.fromTemporal(zoned("+02:00")).toString()).to.equal("2026-07-01T12:00:00.000+02:00");
			expect(DateTime.fromTemporal(plain).toString()).to.equal("2026-07-01T12:00:00.000");
		});
	});
	it("IANA zones should throw a clear error", (): void => {
		withGlobalTemporal(undefined, (): void => {
			// note: use a zone that is not in the cache yet
			expect(errorName(() => TimeZone.zone("Antarctica/Troll"))).to.equal("timezonecomplete.NotFound.Temporal");
			expect(errorName(() => new DateTime("2026-07-01T12:00:00 Antarctica/Troll"))).to.equal("timezonecomplete.NotFound.Temporal");
		});
		expect(TimeZone.zone("Antarctica/Troll").name()).to.equal("Antarctica/Troll");
	});
	it("everything else should work", (): void => {
		withGlobalTemporal(undefined, (): void => {
			const utc = new DateTime("2026-07-01T12:00:00 UTC");
			expect(utc.add(days(1)).toString()).to.equal("2026-07-02T12:00:00.000 UTC");
			expect(utc.toZone(TimeZone.zone("+01:00")).toString()).to.equal("2026-07-01T13:00:00.000+01:00");
			expect(utc.toZone(TimeZone.local()).unixUtcMillis()).to.equal(utc.unixUtcMillis());
			expect(new DateTime(new Date(0), DateFunctions.GetUTC, TimeZone.utc()).format("yyyy-MM-dd zzz")).to.equal("1970-01-01 UTC");
			expect(new Period(utc, hours(5)).findFirst(utc).toString()).to.equal("2026-07-01T17:00:00.000 UTC");
			expect(DateTime.nowUtc().zone()).to.equal(TimeZone.utc());
		});
	});
});

describe("DateTime.fromTemporal() argument checking", (): void => {
	it("should throw on anything else than a ZonedDateTime or PlainDateTime", (): void => {
		for (const value of [undefined, null, 1, "2026-07-01", {}, new Date(), new DateTime(), hours(1)]) {
			expect(errorName(() => DateTime.fromTemporal(value as any))).to.equal("timezonecomplete.Argument.Value");
		}
	});
	it("should throw on a non-existing zone", (): void => {
		expect(errorName(() => DateTime.fromTemporal({ epochMilliseconds: 0, timeZoneId: "Foo/Bar" })))
			.to.equal("timezonecomplete.NotFound.Zone");
	});
});

describe("Duration.fromTemporal() argument checking", (): void => {
	it("should throw on anything else than a Temporal.Duration", (): void => {
		for (const value of [undefined, null, 1, "PT1H", {}, { hours: 1 }, hours(1)]) {
			expect(errorName(() => Duration.fromTemporal(value as any))).to.equal("timezonecomplete.Argument.Value");
		}
	});
});

describe("DateTime.toTemporal()", (): void => {
	it("should convert an unaware date to a PlainDateTime", (): void => {
		const t = new DateTime("2026-07-01T12:13:14.156").toTemporal();
		expect(t).to.be.instanceOf(temporal.PlainDateTime);
		expect(t.toString()).to.equal("2026-07-01T12:13:14.156");
	});
	it("should convert an aware date to a ZonedDateTime", (): void => {
		const t = new DateTime("2026-07-01T12:13:14.156 Europe/Amsterdam").toTemporal();
		expect(t).to.be.instanceOf(temporal.ZonedDateTime);
		expect(t.toString()).to.equal("2026-07-01T12:13:14.156+02:00[Europe/Amsterdam]");
	});
	it("should convert UTC and fixed offsets", (): void => {
		expect(new DateTime("2026-07-01T12:00:00Z").toTemporal().toString()).to.equal("2026-07-01T12:00:00+00:00[+00:00]");
		expect(new DateTime("2026-07-01T12:00:00 UTC").toTemporal().toString()).to.equal("2026-07-01T12:00:00+00:00[UTC]");
		expect(new DateTime("2026-07-01T12:00:00-03:30").toTemporal().toString()).to.equal("2026-07-01T12:00:00-03:30[-03:30]");
	});
	it("should convert local time to the time zone of the computer", (): void => {
		const d = new DateTime("2026-07-01T12:13:14.156 localtime");
		const t = d.toTemporal();
		expect(t.timeZoneId).to.equal(temporal.Now.zonedDateTimeISO().timeZoneId);
		expect(t.epochMilliseconds).to.equal(d.unixUtcMillis());
		expect(t.hour).to.equal(12);
	});
	it("should keep both occurrences of an ambiguous local time apart", (): void => {
		const zone = TimeZone.zone("Europe/Amsterdam");
		const first = new DateTime("2025-10-26T00:30:00Z").toZone(zone);
		const second = new DateTime("2025-10-26T01:30:00Z").toZone(zone);
		expect(first.toTemporal().toString()).to.equal("2025-10-26T02:30:00+02:00[Europe/Amsterdam]");
		expect(second.toTemporal().toString()).to.equal("2025-10-26T02:30:00+01:00[Europe/Amsterdam]");
	});
	it("should convert dates before 1970", (): void => {
		expect(new DateTime("1969-12-31T23:59:59.999").toTemporal().toString()).to.equal("1969-12-31T23:59:59.999");
		expect(new DateTime("1969-12-31T23:59:59.999 UTC").toTemporal().epochMilliseconds).to.equal(-1);
	});
	it("should throw a named error for dates that Temporal does not support", (): void => {
		expect(errorName(() => new DateTime(300000, 1, 1).toTemporal())).to.equal("timezonecomplete.TemporalConversion");
	});
});

describe("DateTime.fromTemporal()", (): void => {
	it("should convert a PlainDateTime to an unaware date", (): void => {
		const d = DateTime.fromTemporal(temporal.PlainDateTime.from("2026-07-01T12:13:14.156"));
		expect(d.zone()).to.equal(undefined);
		expect(d.toString()).to.equal("2026-07-01T12:13:14.156");
	});
	it("should convert a ZonedDateTime to an aware date", (): void => {
		const d = DateTime.fromTemporal(temporal.ZonedDateTime.from("2026-07-01T12:13:14.156[Europe/Amsterdam]"));
		expect(d.toString()).to.equal("2026-07-01T12:13:14.156 Europe/Amsterdam");
		expect(d.offset()).to.equal(120);
	});
	it("should convert UTC and fixed offsets", (): void => {
		const utc = temporal.ZonedDateTime.from("2026-07-01T12:00[UTC]");
		const fixed = temporal.ZonedDateTime.from("2026-07-01T12:00[-03:30]");
		expect(DateTime.fromTemporal(utc).toString()).to.equal("2026-07-01T12:00:00.000 UTC");
		expect(DateTime.fromTemporal(fixed).toString()).to.equal("2026-07-01T12:00:00.000-03:30");
	});
	it("should cut off microseconds and nanoseconds, also before 1970", (): void => {
		for (const s of ["2026-07-01T12:13:14.156999999", "1969-07-01T12:13:14.156999999"]) {
			const expected = s.slice(0, -6);
			expect(DateTime.fromTemporal(temporal.PlainDateTime.from(s)).toString()).to.equal(expected);
			expect(DateTime.fromTemporal(temporal.ZonedDateTime.from(s + "[UTC]")).toString()).to.equal(expected + " UTC");
		}
	});
	it("should keep both occurrences of an ambiguous local time apart", (): void => {
		for (const offset of [2, 1]) {
			const t = temporal.ZonedDateTime.from(`2025-10-26T02:30:00+0${offset}:00[Europe/Amsterdam]`);
			const d = DateTime.fromTemporal(t);
			expect(d.unixUtcMillis()).to.equal(t.epochMilliseconds);
			expect(d.hour()).to.equal(2);
		}
	});
	it("should convert other calendars to ISO", (): void => {
		const plain = temporal.PlainDateTime.from("2026-07-01T12:00").withCalendar("buddhist");
		const zoned = temporal.ZonedDateTime.from("2026-07-01T12:00[UTC]").withCalendar("buddhist");
		expect(plain.year).to.equal(2569);
		expect(DateTime.fromTemporal(plain).toString()).to.equal("2026-07-01T12:00:00.000");
		expect(DateTime.fromTemporal(zoned).toString()).to.equal("2026-07-01T12:00:00.000 UTC");
	});
	it("should throw for other Temporal types", (): void => {
		for (const value of [
			temporal.PlainDate.from("2026-07-01"), temporal.PlainTime.from("12:00"), temporal.Instant.from("2026-07-01T12:00Z"),
			temporal.Duration.from("PT1H")
		]) {
			expect(errorName(() => DateTime.fromTemporal(value))).to.equal("timezonecomplete.Argument.Value");
		}
	});
	for (const iso of ["1950-01-01T00:00:00.001Z", "2026-01-01T00:00:00Z", "2026-07-01T00:00:00Z"]) {
		it(`should give the same date after a round trip, for all zones at ${iso}`, (): void => {
			let count = 0;
			for (const name of (Intl as any).supportedValuesOf("timeZone")) {
				const d = new DateTime(iso).toZone(TimeZone.zone(name));
				expect(DateTime.fromTemporal(d.toTemporal()).identical(d)).to.equal(true, name);
				++count;
			}
			expect(count).to.be.greaterThan(400);
		});
	}
});

describe("Duration.toTemporal()", (): void => {
	it("should keep the unit of whole amounts", (): void => {
		expect(milliseconds(1500).toTemporal().milliseconds).to.equal(1500);
		expect(seconds(90).toTemporal().seconds).to.equal(90);
		expect(minutes(90).toTemporal().minutes).to.equal(90);
		expect(hours(36).toTemporal().toString()).to.equal("PT36H");
		expect(days(40).toTemporal().toString()).to.equal("P40D");
		expect(new Duration(6, TimeUnit.Week).toTemporal().toString()).to.equal("P6W");
		expect(months(18).toTemporal().toString()).to.equal("P18M");
		expect(years(2).toTemporal().toString()).to.equal("P2Y");
	});
	it("should convert zero and negative amounts", (): void => {
		expect(new Duration().toTemporal().toString()).to.equal("PT0S");
		expect(hours(-36).toTemporal().toString()).to.equal("-PT36H");
	});
	it("should split fractional hours, minutes and seconds", (): void => {
		expect(hours(1.5).toTemporal().toString()).to.equal("PT1H30M");
		expect(hours(-1.5).toTemporal().toString()).to.equal("-PT1H30M");
		expect(hours(1 / 3).toTemporal().toString()).to.equal("PT20M");
		expect(minutes(2.51).toTemporal().toString()).to.equal("PT2M30.6S");
		expect(seconds(1.234).toTemporal().toString()).to.equal("PT1.234S");
	});
	it("should round fractional milliseconds", (): void => {
		expect(milliseconds(1.6).toTemporal().milliseconds).to.equal(2);
		expect(milliseconds(-1.6).toTemporal().milliseconds).to.equal(-2);
	});
	it("should convert years to months and weeks to days if that is exact", (): void => {
		expect(years(1.5).toTemporal().toString()).to.equal("P18M");
		expect(days(14).convert(TimeUnit.Week).toTemporal().toString()).to.equal("P2W");
		expect(new Duration(3 / 7, TimeUnit.Week).toTemporal().toString()).to.equal("P3D");
	});
	it("should throw for other fractional amounts", (): void => {
		for (const d of [days(1.5), months(0.5), years(0.3), new Duration(0.5, TimeUnit.Week)]) {
			expect(errorName(() => d.toTemporal())).to.equal("timezonecomplete.TemporalConversion", d.toString());
		}
	});
	it("should throw a named error for amounts that Temporal does not support", (): void => {
		expect(errorName(() => years(1e12).toTemporal())).to.equal("timezonecomplete.TemporalConversion");
	});
});

describe("Duration.fromTemporal()", (): void => {
	function convert(s: string): string {
		return Duration.fromTemporal(temporal.Duration.from(s)).toString();
	}
	it("should keep the unit", (): void => {
		expect(convert("P2Y")).to.equal("2 years");
		expect(convert("P18M")).to.equal("18 months");
		expect(convert("P2W")).to.equal("2 weeks");
		expect(convert("P9D")).to.equal("9 days");
		expect(convert("PT36H")).to.equal("36 hours");
		expect(convert("PT90M")).to.equal("90 minutes");
		expect(convert("PT90S")).to.equal("90 seconds");
		expect(convert("PT0.5S")).to.equal("500 milliseconds");
	});
	it("should use the smallest unit", (): void => {
		expect(convert("P1Y6M")).to.equal("18 months");
		expect(convert("P1W2D")).to.equal("9 days");
		expect(convert("PT1H30M")).to.equal("90 minutes");
		expect(convert("PT1H1S")).to.equal("3601 seconds");
		expect(convert("PT1M0.001S")).to.equal("60001 milliseconds");
	});
	it("should convert zero and negative amounts", (): void => {
		expect(convert("PT0S")).to.equal("0 milliseconds");
		expect(convert("-P1Y6M")).to.equal("-18 months");
		expect(convert("-PT1H30M")).to.equal("-90 minutes");
	});
	it("should convert microseconds and nanoseconds to fractional milliseconds", (): void => {
		expect(Duration.fromTemporal(temporal.Duration.from({ microseconds: 1500 })).milliseconds()).to.equal(1.5);
		expect(Duration.fromTemporal(temporal.Duration.from({ nanoseconds: 500000 })).milliseconds()).to.equal(0.5);
	});
	it("should throw if the value does not fit in one unit", (): void => {
		for (const s of ["P1M2D", "P1Y1W", "P1DT12H", "P1MT1H", "P1M1DT1H"]) {
			expect(errorName(() => convert(s))).to.equal("timezonecomplete.TemporalConversion", s);
		}
	});
});
