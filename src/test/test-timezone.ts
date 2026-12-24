/**
 * Copyright(c) 2014 ABB Switzerland Ltd.
 */

"use strict";

import sourcemapsupport = require("source-map-support");
// Enable source-map support for backtraces. Causes TS files & linenumbers to show up in them.
sourcemapsupport.install({ handleUncaughtExceptions: false });

import * as assert from "node:assert";
import { expect } from "chai";

import { DateFunctions, DateTime, NormalizeOption, TimeSource, TimeStruct, TimeZone } from "../lib/index";
import * as index from "../lib/index";

// Fake time source
class TestTimeSource implements TimeSource {
	public currentTime: Date = new Date("2014-01-03T04:05:06.007Z");

	public now(): Date {
		return this.currentTime;
	}
}

// Insert fake time source so that now() is stable
const testTimeSource: TestTimeSource = new TestTimeSource();
DateTime.timeSource = testTimeSource;

/**
 * Returns the name of the error that cb throws
 */
function errorName(cb: () => any): string | undefined {
	try {
		cb();
	} catch (e: any) {
		return e.name;
	}
	return undefined;
}

describe("timezone loose", (): void => {
	describe("local()", (): void => {
		it("should create a local time zone", (): void => {
			const t: TimeZone = index.local();
			const localOffset: number = (testTimeSource.now()).getTimezoneOffset();
			expect(t.offsetForZoneDate(testTimeSource.now(), DateFunctions.Get)).to.equal(-1 * localOffset);
			expect(t.offsetForUtcDate(testTimeSource.now(), DateFunctions.GetUTC)).to.equal(-1 * localOffset);
		});
		it("should cache the time zone objects", (): void => {
			const t: TimeZone = index.local();
			const u: TimeZone = index.local();
			expect(t).to.equal(u);
		});
	});

	describe("utc()", (): void => {
		it("should create a UTC zone", (): void => {
			const t: TimeZone = index.utc();
			expect(t.offsetForZone(2014, 2, 3, 4, 5, 6, 7)).to.equal(0);
			expect(t.offsetForUtc(2014, 2, 3, 4, 5, 6, 7)).to.equal(0);
		});
		it("should cache the time zone objects", (): void => {
			const t: TimeZone = index.utc();
			const u: TimeZone = index.utc();
			expect(t).to.equal(u);
		});
	});

	describe("zone(number)", (): void => {
		it("should create a time zone for a whole number", (): void => {
			const t: TimeZone = index.zone(60);
			expect(t.offsetForZone(2014, 7, 1, 2, 3, 4, 5)).to.equal(60);
			expect(t.offsetForUtc(2014, 7, 1, 2, 3, 4, 5)).to.equal(60);
		});
	});

	describe("zone(string)", (): void => {
		it("should create a time zone for a positive ISO offset", (): void => {
			const t: TimeZone = index.zone("+01:30");
			expect(t.offsetForUtc(2014, 1, 1, 1, 2, 3, 4)).to.equal(90);
		});
		it("should throw for nonexisting name", (): void => {
			assert.throws((): void => {
				index.zone("Nederland/Lutjebroek");
			});
		});
		it("should throw if a zone without DST is requested", (): void => {
			expect(errorName(() => (index.zone as any)("Europe/Amsterdam", false))).to.equal("timezonecomplete.NotSupported.WithoutDst");
		});
	});

	describe("isTimeZone()", (): void => {
		it("should return true for Duration", (): void => {
			expect(index.isTimeZone(index.nowUtc().zone())).to.equal(true);
		});
		it("should return false for non-DateTime", (): void => {
			expect(index.isTimeZone(Buffer.from("tralala"))).to.equal(false);
		});
		it("should return false for null", (): void => {
			expect(index.isTimeZone(null)).to.equal(false);
		});
	});
});

describe("TimeZone", (): void => {

	describe("local()", (): void => {
		it("should create a local time zone", (): void => {
			const t: TimeZone = TimeZone.local();
			const localOffset: number = (testTimeSource.now()).getTimezoneOffset();
			expect(t.offsetForZoneDate(testTimeSource.now(), DateFunctions.Get)).to.equal(-1 * localOffset);
			expect(t.offsetForUtcDate(testTimeSource.now(), DateFunctions.GetUTC)).to.equal(-1 * localOffset);
		});
		it("should cache the time zone objects", (): void => {
			const t: TimeZone = TimeZone.local();
			const u: TimeZone = TimeZone.local();
			expect(t).to.equal(u);
		});
	});

	describe("utc()", (): void => {
		it("should create a UTC zone", (): void => {
			const t: TimeZone = TimeZone.utc();
			expect(t.offsetForZone(2014, 2, 3, 4, 5, 6, 7)).to.equal(0);
			expect(t.offsetForUtc(2014, 2, 3, 4, 5, 6, 7)).to.equal(0);
		});
		it("should cache the time zone objects", (): void => {
			const t: TimeZone = TimeZone.utc();
			const u: TimeZone = TimeZone.utc();
			expect(t).to.equal(u);
		});
	});

	describe("zone(number)", (): void => {
		it("should create a time zone for a whole number", (): void => {
			const t: TimeZone = TimeZone.zone(60);
			expect(t.offsetForZone(2014, 7, 1, 2, 3, 4, 5)).to.equal(60);
			expect(t.offsetForUtc(2014, 7, 1, 2, 3, 4, 5)).to.equal(60);
		});
		it("should create a time zone for a negative number", (): void => {
			const t: TimeZone = TimeZone.zone(-60);
			expect(t.offsetForZone(2014, 7, 1, 2, 3, 4, 5)).to.equal(-60);
			expect(t.offsetForUtc(2014, 7, 1, 2, 3, 4, 5)).to.equal(-60);
		});
		it("should not handle DST", (): void => {
			const t: TimeZone = TimeZone.zone(-60);
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(-60);
			expect(t.offsetForZone(2014, 7, 1, 1, 2, 3, 4)).to.equal(-60);
		});
		it("should cache the time zone objects", (): void => {
			const t: TimeZone = TimeZone.zone(-60);
			const u: TimeZone = TimeZone.zone(-60);
			expect(t).to.equal(u);
		});
		assert.throws((): void => { TimeZone.zone(-24 * 60); }, "zone(number) should throw on out of range offset");
		assert.throws((): void => { TimeZone.zone(24 * 60); }, "zone(number) should throw on out of range offset");
	});

	describe("zone(string)", (): void => {
		it("should create a time zone for a positive ISO offset", (): void => {
			const t: TimeZone = TimeZone.zone("+01:30");
			expect(t.offsetForUtc(2014, 1, 1, 1, 2, 3, 4)).to.equal(90);
		});
		it("should create a time zone for a negative ISO offset", (): void => {
			const t: TimeZone = TimeZone.zone("-01:30");
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(-90);
		});
		it("should create a time zone for an ISO offset without a colon", (): void => {
			const t: TimeZone = TimeZone.zone("+0130");
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(90);
		});
		it("should create a time zone for an ISO offset without minutes", (): void => {
			const t: TimeZone = TimeZone.zone("+01");
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(60);
		});
		it("should create a time zone for Zulu", (): void => {
			const t: TimeZone = TimeZone.zone("Z");
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(0);
		});
		it("should return a time zone for an IANA time zone string", (): void => {
			const t: TimeZone = TimeZone.zone("Africa/Asmara");
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(180);
		});
		it("should apply DST by default", (): void => {
			const t: TimeZone = TimeZone.zone("Europe/Amsterdam");
			expect(t.offsetForZone(2014, 7, 1, 1, 2, 3, 4)).to.equal(120);
		});
		it("should throw a clear error if a zone without DST is requested", (): void => {
			// version 5 supported this. JavaScript code may still use it, and the names may be stored somewhere
			const zone = TimeZone.zone as any;
			expect(errorName(() => zone("Europe/Amsterdam", false))).to.equal("timezonecomplete.NotSupported.WithoutDst");
			expect(errorName(() => zone("Europe/Amsterdam without DST"))).to.equal("timezonecomplete.NotSupported.WithoutDst");
			expect(errorName(() => zone("Europe/Amsterdam without DST", true))).to.equal("timezonecomplete.NotSupported.WithoutDst");
		});
		it("should ignore the version 5 DST flag if it has no effect", (): void => {
			const zone = TimeZone.zone as any;
			expect(zone("Europe/Amsterdam", true)).to.equal(TimeZone.zone("Europe/Amsterdam"));
			expect(zone("Etc/GMT", false)).to.equal(TimeZone.zone("Etc/GMT"));
			expect(zone("Etc/GMT without DST")).to.equal(TimeZone.zone("Etc/GMT"));
			expect(zone("+01:00", false)).to.equal(TimeZone.zone("+01:00"));
			expect(zone("localtime", false)).to.equal(TimeZone.local());
		});
		it("should correct the case of the name", (): void => {
			expect(TimeZone.zone("europe/amsterdam").name()).to.equal("Europe/Amsterdam");
			expect(TimeZone.zone("europe/amsterdam")).to.equal(TimeZone.zone("Europe/Amsterdam"));
		});
		it("should keep the names of linked zones", (): void => {
			expect(TimeZone.zone("Asia/Calcutta").name()).to.equal("Asia/Calcutta");
			expect(TimeZone.zone("US/Eastern").name()).to.equal("US/Eastern");
		});
		it("should throw for anything that is not a zone name", (): void => {
			// note that Temporal does accept some of these
			for (const name of ["Foo/Bar", "GMT+1", "T1200Z", "T12:00[Europe/Paris]", "constructor", "__proto__"]) {
				expect(errorName(() => TimeZone.zone(name)), name).to.equal("timezonecomplete.NotFound.Zone");
			}
		});
		it("should return a time zone for local time", (): void => {
			const t: TimeZone = TimeZone.zone("localtime");
			expect(t.equals(TimeZone.local())).to.equal(true);
		});
		it("should cache the time zone objects", (): void => {
			const t: TimeZone = TimeZone.zone("-01:30");
			const u: TimeZone = TimeZone.zone("-01:30");
			expect(t).to.equal(u);
		});
		it("should cache the time zone objects even when different formats given", (): void => {
			const t: TimeZone = TimeZone.zone("Z");
			const u: TimeZone = TimeZone.zone("+00:00");
			expect(t).to.equal(u);
		});
		it("should throw on out-of-range hours", (): void => {
			assert.throws((): void => { TimeZone.zone("+24:00"); }, "zone(string) should throw on out of range input");
			assert.throws((): void => { TimeZone.zone("-24:00"); }, "zone(string) should throw on out of range input");
		});
		it("should throw on out-of-range minutes", (): void => {
			assert.throws((): void => { TimeZone.zone("+01:60"); }, "zone(string) should throw on out of range input");
			assert.throws((): void => { TimeZone.zone("-01:60"); }, "zone(string) should throw on out of range input");
		});
	});

	describe("offsetForUtc()", (): void => {
		it("should work for local time", (): void => {
			const t = TimeZone.local();
			// check DST changes
			const d1 = new Date(2014, 1, 1, 1, 2, 3, 4);
			const d2 = new Date(2014, 7, 1, 1, 2, 3, 4);
			expect(t.offsetForUtc(2014, 1, 1, 1, 2, 3, 4)).to.equal(-1 * d1.getTimezoneOffset());
			expect(t.offsetForUtc(2014, 7, 1, 1, 2, 3, 4)).to.equal(-1 * d2.getTimezoneOffset());
		});
		it("should work for IANA zone", (): void => {
			const t = TimeZone.zone("America/Edmonton");
			// check DST changes
			expect(t.offsetForUtc(2014, 1, 1, 1, 2, 3, 4)).to.equal(-7 * 60);
			expect(t.offsetForUtc(2014, 7, 1, 1, 2, 3, 4)).to.equal(-6 * 60);
		});
		it("should work for around DST", (): void => {
			const t = TimeZone.zone("Europe/Amsterdam");
			expect(t.offsetForUtc(2014, 10, 26, 1, 59, 59, 0)).to.equal(60);
		});
		it("should work for fixed offset", (): void => {
			const t = TimeZone.zone("+0130");
			// check DST changes
			expect(t.offsetForUtc(2014, 1, 1, 1, 2, 3, 4)).to.equal(90);
			expect(t.offsetForUtc(2014, 7, 1, 1, 2, 3, 4)).to.equal(90);
		});
		it("should work if time not given", (): void => {
			const t = TimeZone.zone("+0130");
			expect(t.offsetForUtc(2014, 1, 1, 0, 0, 0, 0)).to.equal(90);
		});
	});

	describe("offsetForUtcDate()", (): void => {
		it("should with Get", (): void => {
			const t = TimeZone.zone("Europe/Amsterdam");
			const d = new Date(2014, 2, 26, 3, 0, 1, 0);
			expect(t.offsetForUtcDate(d, DateFunctions.Get)).to.equal(
				t.offsetForUtc(
					d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(),
					d.getMinutes(), d.getSeconds(), d.getMilliseconds()
				)
			);
		});
		it("should with GetUtc", (): void => {
			const t = TimeZone.zone("Europe/Amsterdam");
			const d = new Date(2014, 2, 26, 3, 0, 1, 0);
			expect(t.offsetForUtcDate(d, DateFunctions.GetUTC)).to.equal(
				t.offsetForUtc(
					d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(),
					d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()
				)
			);
		});
	});


	describe("offsetForZone()", (): void => {
		it("should work for local time", (): void => {
			const t = TimeZone.local();
			// check DST changes
			const d1 = new Date(2014, 1, 1, 1, 2, 3, 4);
			const d2 = new Date(2014, 7, 1, 1, 2, 3, 4);
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(-1 * d1.getTimezoneOffset());
			expect(t.offsetForZone(2014, 7, 1, 1, 2, 3, 4)).to.equal(-1 * d2.getTimezoneOffset());
		});
		it("should work for IANA zone", (): void => {
			const t = TimeZone.zone("America/Edmonton");
			// check DST changes
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(-7 * 60);
			expect(t.offsetForZone(2014, 7, 1, 1, 2, 3, 4)).to.equal(-6 * 60);
		});
		it("should work for non-existing DST forward time", (): void => {
			let t = TimeZone.zone("America/Edmonton");
			// check DST changes
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(-7 * 60);
			expect(t.offsetForZone(2014, 7, 1, 1, 2, 3, 4)).to.equal(-6 * 60);
			t = TimeZone.zone("Europe/Amsterdam");
			// non-existing europe/amsterdam date due to DST, should be processed as if rounded up to existing time
			expect(t.offsetForZone(2014, 3, 30, 2, 0, 0, 0)).to.equal(2 * 60);
		});
		it("should work for fixed offset", (): void => {
			const t = TimeZone.zone("+0130");
			// check DST changes
			expect(t.offsetForZone(2014, 1, 1, 1, 2, 3, 4)).to.equal(90);
			expect(t.offsetForZone(2014, 7, 1, 1, 2, 3, 4)).to.equal(90);
		});
		it("should work if time not given", (): void => {
			const t = TimeZone.zone("+0130");
			expect(t.offsetForZone(2014, 1, 1, 0, 0, 0, 0)).to.equal(90);
		});
	});

	describe("offsetForZoneDate()", (): void => {
		it("should with Get", (): void => {
			const t = TimeZone.zone("Europe/Amsterdam");
			const d = new Date(2014, 2, 26, 3, 0, 1, 0);
			expect(t.offsetForZoneDate(d, DateFunctions.Get)).to.equal(
				t.offsetForZone(
					d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(),
					d.getMinutes(), d.getSeconds(), d.getMilliseconds()
				)
			);
		});
		it("should with GetUtc", (): void => {
			const t = TimeZone.zone("Europe/Amsterdam");
			const d = new Date(2014, 2, 26, 3, 0, 1, 0);
			expect(t.offsetForZoneDate(d, DateFunctions.GetUTC)).to.equal(
				t.offsetForZone(
					d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(),
					d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()
				)
			);
		});
	});

	describe("equals()", (): void => {
		it("should handle local zone", (): void => {
			expect(TimeZone.local().equals(TimeZone.local())).to.equal(true);
			expect(TimeZone.local().equals(TimeZone.zone("localtime"))).to.equal(true);
			expect(TimeZone.local().equals(TimeZone.utc())).to.equal(false);
			expect(TimeZone.local().equals(TimeZone.zone(6))).to.equal(false);
		});
		it("should handle offset zone", (): void => {
			expect(TimeZone.zone(3).equals(TimeZone.zone(3))).to.equal(true);
			expect(TimeZone.zone(3).equals(TimeZone.utc())).to.equal(false);
			expect(TimeZone.zone(3).equals(TimeZone.local())).to.equal(false);
			expect(TimeZone.zone(3).equals(TimeZone.zone(-1))).to.equal(false);
			expect(TimeZone.zone("+03:00").equals(TimeZone.zone(180))).to.equal(true);
		});
		it("should handle proper zone", (): void => {
			expect(TimeZone.zone("Europe/Amsterdam").equals(TimeZone.zone("Europe/Amsterdam"))).to.equal(true);
			expect(TimeZone.zone("Europe/Amsterdam").equals(TimeZone.utc())).to.equal(false);
			expect(TimeZone.zone("Europe/Amsterdam").equals(TimeZone.local())).to.equal(false);
			expect(TimeZone.zone("Europe/Amsterdam").equals(TimeZone.zone(-1))).to.equal(false);
		});
		it("should handle UTC in different forms", (): void => {
			expect(TimeZone.utc().equals(TimeZone.zone("GMT"))).to.equal(true);
			expect(TimeZone.utc().equals(TimeZone.zone("UTC"))).to.equal(true);
			expect(TimeZone.utc().equals(TimeZone.zone(0))).to.equal(true);
		});
	});

	describe("identical()", (): void => {
		it("should handle local zone", (): void => {
			expect(TimeZone.local().identical(TimeZone.local())).to.equal(true);
			expect(TimeZone.local().identical(TimeZone.zone("localtime"))).to.equal(true);
			expect(TimeZone.local().identical(TimeZone.utc())).to.equal(false);
			expect(TimeZone.local().identical(TimeZone.zone(6))).to.equal(false);
		});
		it("should handle offset zone", (): void => {
			expect(TimeZone.zone(3).identical(TimeZone.zone(3))).to.equal(true);
			expect(TimeZone.zone(3).identical(TimeZone.utc())).to.equal(false);
			expect(TimeZone.zone(3).identical(TimeZone.local())).to.equal(false);
			expect(TimeZone.zone(3).identical(TimeZone.zone(-1))).to.equal(false);
			expect(TimeZone.zone("+03:00").identical(TimeZone.zone(180))).to.equal(true);
		});
		it("should handle proper zone", (): void => {
			expect(TimeZone.zone("Europe/Amsterdam").identical(TimeZone.zone("Europe/Amsterdam"))).to.equal(true);
			expect(TimeZone.zone("Europe/Amsterdam").identical(TimeZone.utc())).to.equal(false);
			expect(TimeZone.zone("Europe/Amsterdam").identical(TimeZone.local())).to.equal(false);
			expect(TimeZone.zone("Europe/Amsterdam").identical(TimeZone.zone(-1))).to.equal(false);
		});
		it("should handle UTC in different forms", (): void => {
			expect(TimeZone.zone("UTC").identical(TimeZone.zone("GMT"))).to.equal(false);
			expect(TimeZone.utc().identical(TimeZone.zone(0))).to.equal(false);
		});
	});

	describe("stringToOffset()", (): void => {
		it("should work for Z", (): void => {
			expect(TimeZone.stringToOffset("Z")).to.equal(0);
			expect(TimeZone.stringToOffset("+00:00")).to.equal(0);
			expect(TimeZone.stringToOffset("-01:30")).to.equal(-90);
			expect(TimeZone.stringToOffset("-01")).to.equal(-60);
		});
	});

	describe("isUtc()", (): void => {
		it("should return true for equivalent zones", (): void => {
			for (const name of [
				"Etc/GMT", "Etc/GMT+0", "Etc/GMT-0", "Etc/GMT0", "Etc/Greenwich", "Etc/UCT", "Etc/UTC", "Etc/Universal", "Etc/Zulu",
				"GMT", "GMT+0", "GMT-0", "GMT0", "Greenwich", "UCT", "UTC", "Universal", "Zulu", "Z", "+00:00"
			]) {
				expect(TimeZone.zone(name).isUtc(), name).to.equal(true);
			}
		});
		it("should return false for other zones", (): void => {
			// includes zones that currently have an offset of 0
			for (const name of ["Europe/London", "Africa/Abidjan", "Atlantic/Reykjavik", "Etc/GMT+1", "Europe/Amsterdam", "localtime", "+01:00"]) {
				expect(TimeZone.zone(name).isUtc(), name).to.equal(false);
			}
		});
	});

	describe("hasDst()", (): void => {
		it("should work for local timezone", (): void => {
			expect(TimeZone.local().hasDst()).to.equal(false);
		});
		it("should work for offset timezone", (): void => {
			expect(TimeZone.zone(3).hasDst()).to.equal(false);
		});
		it("should work for named zone without DST", (): void => {
			expect(TimeZone.zone("UTC").hasDst()).to.equal(false);
		});
		it("should work for named zone with DST", (): void => {
			expect(TimeZone.zone("Europe/Amsterdam").hasDst()).to.equal(true);
		});
		it("should work for the southern hemisphere, half-hour DST and negative DST", (): void => {
			for (const name of ["Australia/Sydney", "Australia/Lord_Howe", "Europe/Dublin", "Africa/Casablanca"]) {
				expect(TimeZone.zone(name).hasDst(), name).to.equal(true);
			}
		});
		it("should return true for zones that had DST in the past", (): void => {
			for (const name of ["Europe/Moscow", "Asia/Tokyo", "America/Sao_Paulo"]) {
				expect(TimeZone.zone(name).hasDst(), name).to.equal(true);
			}
		});
		it("should return false for zones that only changed their standard offset", (): void => {
			for (const name of ["Africa/Nairobi", "Asia/Kathmandu", "Asia/Dubai", "America/Caracas"]) {
				expect(TimeZone.zone(name).hasDst(), name).to.equal(false);
			}
		});
	});

	describe("abbreviationForUtc()", (): void => {
		it("should work for local timezone", (): void => {
			expect(TimeZone.local().abbreviationForUtc(2014, 1, 1, 0, 0, 0, 0)).to.equal("local");
		});
		it("should work for offset timezone", (): void => {
			expect(TimeZone.zone(3).abbreviationForUtc(2014, 1, 1, 0, 0, 0, 0)).to.equal(TimeZone.zone(3).toString());
		});
		it("should work for named zone without DST", (): void => {
			expect(TimeZone.zone("UTC").abbreviationForUtc(2014, 1, 1, 0, 0, 0, 0)).to.equal("UTC");
		});
		it("should work for named zone with DST", (): void => {
			expect(TimeZone.zone("Europe/Amsterdam").abbreviationForUtc(2014, 7, 1, 0, 0, 0, 0)).to.equal("CEST");
			expect(TimeZone.zone("Europe/Amsterdam").abbreviationForUtc(2014, 1, 1, 0, 0, 0, 0)).to.equal("CET");
			expect(TimeZone.zone("America/New_York").abbreviationForUtc(2014, 7, 1, 0, 0, 0, 0)).to.equal("EDT");
			expect(TimeZone.zone("America/New_York").abbreviationForUtc(2014, 1, 1, 0, 0, 0, 0)).to.equal("EST");
		});
		it("should change at the DST change", (): void => {
			const t = TimeZone.zone("Europe/Amsterdam");
			expect(t.abbreviationForUtc(2014, 3, 30, 0, 59, 59, 999)).to.equal("CET");
			expect(t.abbreviationForUtc(2014, 3, 30, 1, 0, 0, 0)).to.equal("CEST");
		});
		it("should return a DST-agnostic abbreviation if requested", (): void => {
			const time = TimeStruct.fromComponents(2014, 7, 1);
			expect(TimeZone.zone("Europe/Amsterdam").abbreviationForUtc(time, false)).to.equal("CET");
			expect(TimeZone.zone("America/New_York").abbreviationForUtc(time, false)).to.equal("ET");
		});
		it("should return the offset if there is no abbreviation", (): void => {
			expect(TimeZone.zone("America/Sao_Paulo").abbreviationForUtc(2024, 1, 1, 0, 0, 0, 0)).to.equal("UTC-0300");
			expect(TimeZone.zone("Asia/Kathmandu").abbreviationForUtc(TimeStruct.fromComponents(2024, 1, 1), false)).to.equal("UTC+0545");
		});
		it("should return the zone name if there is no DST-agnostic abbreviation", (): void => {
			expect(TimeZone.zone("America/Sao_Paulo").abbreviationForUtc(TimeStruct.fromComponents(2024, 1, 1), false))
				.to.equal("America/Sao_Paulo");
		});
	});

	describe("toString()", (): void => {
		it("should return the name", (): void => {
			expect(TimeZone.zone("Europe/Amsterdam").toString()).to.equal("Europe/Amsterdam");
			expect(TimeZone.zone("+01:00").toString()).to.equal("+01:00");
			expect(TimeZone.local().toString()).to.equal("localtime");
		});
	});

	describe("clone()", (): void => {
		it("should not actually clone because time zones are cached", (): void => {
			const p = TimeZone.zone("Europe/Amsterdam");
			const q = p.clone();
			expect(p).to.equal(q);
		});
	});

	describe("IANA zone offsets", (): void => {
		const offset = (zone: string, iso: string): number => TimeZone.zone(zone).offsetForUtc(new TimeStruct(Date.parse(iso)));
		const local = (zone: string, iso: string): number => TimeZone.zone(zone).offsetForZone(new TimeStruct(Date.parse(iso + "Z")));
		const expectChange = (zone: string, iso: string, before: number, after: number): void => {
			const at = Date.parse(iso);
			expect(offset(zone, new Date(at - 1).toISOString()), `${zone} before ${iso}`).to.equal(before);
			expect(offset(zone, iso), `${zone} at ${iso}`).to.equal(after);
		};

		it("should change at DST changes", (): void => {
			expectChange("Europe/Amsterdam", "2014-03-30T01:00:00.000Z", 60, 120);
			expectChange("Europe/Amsterdam", "2014-10-26T01:00:00.000Z", 120, 60);
			// issue #50
			expectChange("America/Detroit", "2021-03-14T07:00:00.000Z", -300, -240);
			expectChange("America/Detroit", "2021-11-07T06:00:00.000Z", -240, -300);
			// issue #135
			expectChange("Africa/Cairo", "2026-10-29T21:00:00.000Z", 180, 120);
			expectChange("Asia/Tehran", "2017-03-21T20:30:00.000Z", 210, 270);
			expectChange("Asia/Dhaka", "2009-12-31T17:00:00.000Z", 420, 360);
		});
		it("should change at other offset changes", (): void => {
			expectChange("Europe/Moscow", "2014-10-25T22:00:00.000Z", 240, 180);
			expectChange("Europe/Volgograd", "2020-12-26T22:00:00.000Z", 240, 180);
			expectChange("Pacific/Norfolk", "2015-10-03T14:30:00.000Z", 690, 660);
			expectChange("Asia/Dushanbe", "1991-09-08T21:00:00.000Z", 360, 300);
			expectChange("Pacific/Apia", "2011-12-30T10:00:00.000Z", -600, 840);
		});
		it("should apply DST in years after a break", (): void => {
			expect(offset("Africa/Cairo", "2024-07-01T12:00:00.000Z")).to.equal(180);
			expect(offset("Africa/Cairo", "2024-12-01T12:00:00.000Z")).to.equal(120);
			expect(offset("America/Port-au-Prince", "2018-07-01T12:00:00.000Z")).to.equal(-240);
			expect(offset("America/Port-au-Prince", "2018-12-01T12:00:00.000Z")).to.equal(-300);
		});
		it("should work in the far future", (): void => {
			expect(offset("Europe/Amsterdam", "2200-07-01T12:00:00.000Z")).to.equal(120);
			expect(offset("Europe/Amsterdam", "2200-12-01T12:00:00.000Z")).to.equal(60);
		});
		it("should work for offsets with seconds", (): void => {
			expect(offset("America/Swift_Current", "1880-01-01T00:00:00.000Z")).to.be.within(-432, -431);
			const d = new DateTime("1880-01-01T00:00:00 America/Swift_Current");
			expect(d.toZone(TimeZone.utc()).toZone(d.zone()).toString()).to.equal(d.toString());
		});
		it("should take the first offset if the local time occurs twice", (): void => {
			expect(local("Europe/Amsterdam", "2014-10-26T01:59:59.999")).to.equal(120);
			expect(local("Europe/Amsterdam", "2014-10-26T02:00:00.000")).to.equal(120);
			expect(local("Europe/Amsterdam", "2014-10-26T02:59:59.999")).to.equal(120);
			expect(local("Europe/Amsterdam", "2014-10-26T03:00:00.000")).to.equal(60);
			expect(local("Europe/Moscow", "2014-10-26T01:30:00.000")).to.equal(240);
			expect(local("Africa/Khartoum", "2017-10-31T23:30:00.000")).to.equal(180);
			expect(local("Africa/Khartoum", "2017-11-01T00:00:00.000")).to.equal(120);
		});
		it("should use the offset after the change for non-existing local times", (): void => {
			expect(local("Europe/Amsterdam", "2014-03-30T01:59:59.999")).to.equal(60);
			expect(local("Europe/Amsterdam", "2014-03-30T02:00:00.000")).to.equal(120);
			expect(local("Europe/Amsterdam", "2014-03-30T03:00:00.000")).to.equal(120);
		});
		it("should work for CET", (): void => {
			expect(offset("CET", "1916-01-01T00:00:00.000Z")).to.equal(60);
			expect(offset("CET", "2026-07-01T00:00:00.000Z")).to.equal(120);
		});
	});

	describe("normalizeZoneTime()", (): void => {
		const normalize = (zone: string, s: string, opt?: NormalizeOption): string => {
			const result = TimeZone.zone(zone).normalizeZoneTime(TimeStruct.fromString(s), opt).toString();
			// should give the same result for a number
			expect(new TimeStruct(TimeZone.zone(zone).normalizeZoneTime(TimeStruct.fromString(s).unixMillis, opt)).toString()).to.equal(result);
			return result;
		};

		it("should not change existing times", (): void => {
			for (const s of [
				"2014-08-14T03:00:00.000", "2014-03-30T01:59:59.999", "2014-03-30T03:00:00.000",
				"2014-10-26T00:59:59.999", "2014-10-26T01:00:00.000", "2014-10-26T02:00:00.000", "2014-10-26T02:30:00.000"
			]) {
				expect(normalize("Europe/Amsterdam", s)).to.equal(s);
				expect(normalize("Europe/Amsterdam", s, NormalizeOption.Down)).to.equal(s);
			}
		});
		it("should round up by default", (): void => {
			expect(normalize("Europe/Amsterdam", "2014-03-30T02:00:00.000")).to.equal("2014-03-30T03:00:00.000");
			expect(normalize("Europe/Amsterdam", "2014-03-30T02:59:59.999")).to.equal("2014-03-30T03:59:59.999");
			expect(normalize("Europe/Amsterdam", "2014-03-30T02:00:00.001", NormalizeOption.Up)).to.equal("2014-03-30T03:00:00.001");
		});
		it("should round down if asked", (): void => {
			expect(normalize("Europe/Amsterdam", "2014-03-30T02:00:00.000", NormalizeOption.Down)).to.equal("2014-03-30T01:00:00.000");
			expect(normalize("Europe/Amsterdam", "2014-03-30T02:59:59.999", NormalizeOption.Down)).to.equal("2014-03-30T01:59:59.999");
		});
		it("should work for an offset change without DST", (): void => {
			expect(normalize("Africa/Bissau", "1975-01-01T00:30:00.000")).to.equal("1975-01-01T01:30:00.000");
		});
		it("should not do anything for UTC, fixed offsets and local time", (): void => {
			for (const zone of ["UTC", "GMT", "+01:00", "localtime"]) {
				expect(normalize(zone, "2014-03-30T02:30:00.000")).to.equal("2014-03-30T02:30:00.000");
			}
		});
	});
});
