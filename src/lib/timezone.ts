/**
 * Copyright(c) 2014 ABB Switzerland Ltd.
 *
 * Time zone representation and offset calculation
 */

"use strict";

import assert from "./assert";
import { TimeStruct } from "./basics";
import { error, errorIs, throwError } from "./error";
import { DateFunctions } from "./javascript";
import * as strings from "./strings";
import { getTemporal } from "./temporal";

/**
 * Locales used to find time zone abbreviations, in order of preference. No single locale has them all:
 * e.g. the en-US locale has "EDT" but not "CEST", and en-GB is the other way around.
 */
const ABBREVIATION_LOCALES = ["en-US", "en-GB", "en-AU", "en-NZ", "en-IN", "en-ZA", "en-IE", "ja-JP", "id-ID"];

/**
 * If the clock goes forward and then returns to the same offset within this time, then we regard it as Daylight Saving Time
 */
const MAX_DST_MILLIS = 300 * 24 * 3600 * 1000;

/**
 * Specifies how to handle local times that do not exist because the clock goes forward
 */
export enum NormalizeOption {
	/**
	 * Normalize non-existing times by ADDING the DST offset
	 */
	Up,
	/**
	 * Normalize non-existing times by SUBTRACTING the DST offset
	 */
	Down
}

/**
 * The local time zone for a given date as per OS settings. Note that time zones are cached
 * so you don't necessarily get a new object each time.
 * @throws nothing
 */
export function local(): TimeZone {
	return TimeZone.local();
}

/**
 * Coordinated Universal Time zone. Note that time zones are cached
 * so you don't necessarily get a new object each time.
 * @throws nothing
 */
export function utc(): TimeZone {
	return TimeZone.utc();
}

/**
 * @param offset offset w.r.t. UTC in minutes, e.g. 90 for +01:30. Note that time zones are cached
 * so you don't necessarily get a new object each time.
 * @returns a time zone with the given fixed offset
 * @throws timezonecomplete.Argument.Offset if the given offset is not within -24h...+24h (in minutes)
 */
export function zone(offset: number): TimeZone;

/**
 * Time zone for an offset string or an IANA time zone string. Note that time zones are cached
 * so you don't necessarily get a new object each time.
 * @param name "localtime" for local time,
 *          a TZ database time zone name (e.g. Europe/Amsterdam),
 *          or an offset string (either +01:30, +0130, +01, Z). For a full list of names, see:
 *          https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
 * @throws timezonecomplete.Argument.S if s cannot be parsed
 * @throws timezonecomplete.NotFound.Zone if the JavaScript environment doesn't know the zone name
 * @throws timezonecomplete.NotFound.Temporal if the JavaScript environment does not support Temporal
 * @throws timezonecomplete.NotSupported.WithoutDst for a zone "without DST", which is no longer supported as of version 6
 */
export function zone(name: string): TimeZone;

/**
 * zone() implementation
 */
export function zone(a: any, ...rest: any[]): TimeZone {
	return (TimeZone.zone as any)(a, ...rest);
}

/**
 * The type of time zone
 */
export enum TimeZoneKind {
	/**
	 * Local time offset as determined by JavaScript Date class.
	 */
	Local,
	/**
	 * Fixed offset from UTC, without DST.
	 */
	Offset,
	/**
	 * IANA time zone, using the time zone data of the JavaScript environment. Includes
	 * DST if applicable.
	 */
	Proper
}

/**
 * Time zone. The object is immutable because it is cached:
 * requesting a time zone twice yields the very same object.
 * Note that we use time zone offsets inverted w.r.t. JavaScript Date.getTimezoneOffset(),
 * i.e. offset 90 means +01:30.
 *
 * Time zones come in three flavors: the local time zone, as calculated by JavaScript Date,
 * a fixed offset ("+01:30") without DST, or a IANA timezone ("Europe/Amsterdam") with DST
 * applied depending on the time zone rules.
 */
export class TimeZone {
	/**
	 * Allow not using instanceof
	 */
	public classKind = "TimeZone";

	/**
	 * Time zone identifier:
	 *  "localtime" string for local time
	 *  E.g. "-01:30" for a fixed offset from UTC
	 *  E.g. "UTC" or "Europe/Amsterdam" for an Olsen TZ database time
	 */
	private _name: string;

	/**
	 * The kind of time zone specified by _name
	 */
	private _kind: TimeZoneKind;

	/**
	 * Only for fixed offsets: the offset in minutes
	 */
	private _offset: number;

	/**
	 * Cached result of isUtc()
	 */
	private _isUtc?: boolean;

	/**
	 * Cached result of hasDst()
	 */
	private _hasDst?: boolean;

	/**
	 * Cached formatters for abbreviations, by style and locale
	 */
	private _formatters: { [key: string]: Intl.DateTimeFormat } = {};

	/**
	 * The local time zone for a given date. Note that
	 * the time zone varies with the date: amsterdam time for
	 * 2014-01-01 is +01:00 and amsterdam time for 2014-07-01 is +02:00
	 * @throws nothing
	 */
	public static local(): TimeZone {
		return TimeZone._findOrCreate("localtime");
	}

	/**
	 * The UTC time zone.
	 * @throws nothing
	 */
	public static utc(): TimeZone {
		return TimeZone._findOrCreate("UTC");
	}

	/**
	 * Time zone with a fixed offset
	 * @param offset	offset w.r.t. UTC in minutes, e.g. 90 for +01:30
	 * @throws timezonecomplete.Argument.Offset if the offset is not within -24h...+24h (in minutes)
	 */
	public static zone(offset: number): TimeZone;

	/**
	 * Time zone for an offset string or an IANA time zone string. Note that time zones are cached
	 * so you don't necessarily get a new object each time.
	 * @param s "localtime" for local time,
	 *          a TZ database time zone name (e.g. Europe/Amsterdam),
	 *          or an offset string (either +01:30, +0130, +01, Z). For a full list of names, see:
	 *          https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
	 * @throws timezonecomplete.Argument.S if s cannot be parsed
	 * @throws timezonecomplete.NotFound.Zone if the JavaScript environment doesn't know the zone name
	 * @throws timezonecomplete.NotFound.Temporal if the JavaScript environment does not support Temporal
	 * @throws timezonecomplete.NotSupported.WithoutDst for a zone "without DST", which is no longer supported as of version 6
	 */
	public static zone(s: string): TimeZone;

	/**
	 * zone() implementations
	 */
	public static zone(a: any, ...rest: any[]): TimeZone {
		let name = "";
		// version 5 had a second parameter for this. Do not silently ignore it, that would give different times
		let withoutDst = rest[0] === false;
		switch (typeof (a)) {
			case "string": {
				let s = a as string;
				if (s.indexOf("without DST") >= 0) {
					withoutDst = true;
					s = s.slice(0, s.indexOf("without DST") - 1);
				}
				name = TimeZone._normalizeString(s);
			} break;
			case "number": {
				const offset: number = a as number;
				assert(offset > -24 * 60 && offset < 24 * 60, "Argument.Offset", "TimeZone.zone(): offset out of range");
				name = TimeZone.offsetToString(offset);
			} break;
			/* istanbul ignore next */
			default:
				throwError("Argument.A", `unexpected type for first argument: ${typeof a}`);
		}
		const result = TimeZone._findOrCreate(name);
		assert(
			!withoutDst || !result.hasDst(), "NotSupported.WithoutDst",
			`time zones without DST are not supported as of timezonecomplete version 6: '${name}'. Use a fixed offset instead`
		);
		return result;
	}

	/**
	 * Do not use this constructor, use the static
	 * TimeZone.zone() method instead.
	 * @param name NORMALIZED name, assumed to be correct
	 * @throws nothing
	 */
	private constructor(name: string) {
		this._name = name;
		if (name === "localtime") {
			this._kind = TimeZoneKind.Local;
		} else if (name.charAt(0) === "+" || name.charAt(0) === "-" || name.charAt(0).match(/\d/) || name === "Z") {
			this._kind = TimeZoneKind.Offset;
			this._offset = TimeZone.stringToOffset(name);
		} else {
			this._kind = TimeZoneKind.Proper;
			if (name === "UTC") {
				// by far the most used zone, and this way it also works without Temporal
				this._isUtc = true;
				this._hasDst = false;
			}
		}
	}

	/**
	 * Makes this class appear clonable. NOTE as time zone objects are immutable you will NOT
	 * actually get a clone but the same object.
	 * @throws nothing
	 */
	public clone(): TimeZone {
		return this;
	}

	/**
	 * The time zone identifier. Can be an offset "-01:30" or an
	 * IANA time zone name "Europe/Amsterdam", or "localtime" for
	 * the local time zone.
	 * @throws nothing
	 */
	public name(): string {
		return this._name;
	}

	/**
	 * The kind of time zone (Local/Offset/Proper)
	 * @throws nothing
	 */
	public kind(): TimeZoneKind {
		return this._kind;
	}

	/**
	 * Equality operator. Maps zero offsets and different names for UTC onto
	 * each other. Other time zones are not mapped onto each other.
	 * @throws nothing
	 */
	public equals(other: TimeZone): boolean {
		if (this.isUtc() && other.isUtc()) {
			return true;
		}
		switch (this._kind) {
			case TimeZoneKind.Local: return (other.kind() === TimeZoneKind.Local);
			case TimeZoneKind.Offset: return (other.kind() === TimeZoneKind.Offset && this._offset === other._offset);
			case TimeZoneKind.Proper: return (other.kind() === TimeZoneKind.Proper
				&& this._name === other._name);
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}
	}

	/**
	 * Returns true iff the constructor arguments were identical, so UTC !== GMT
	 * @throws nothing
	 */
	public identical(other: TimeZone): boolean {
		switch (this._kind) {
			case TimeZoneKind.Local: return (other.kind() === TimeZoneKind.Local);
			case TimeZoneKind.Offset: return (other.kind() === TimeZoneKind.Offset && this._offset === other._offset);
			case TimeZoneKind.Proper: return (other.kind() === TimeZoneKind.Proper && this._name === other._name);
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}
	}

	/**
	 * Is this zone equivalent to UTC?
	 * @throws nothing
	 */
	public isUtc(): boolean {
		switch (this._kind) {
			case TimeZoneKind.Local: return false;
			case TimeZoneKind.Offset: return (this._offset === 0);
			case TimeZoneKind.Proper: {
				if (this._isUtc === undefined) {
					const zoned = this._utcToZoned(0);
					this._isUtc = zoned.offsetNanoseconds === 0
						&& !zoned.getTimeZoneTransition("next") && !zoned.getTimeZoneTransition("previous");
				}
				return this._isUtc;
			}
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}

	}

	/**
	 * Does this zone have Daylight Saving Time, or did it ever have it in the past?
	 *
	 * Temporal does not tell whether an offset is DST, so this is derived from the offset changes: if the clock goes forward and
	 * then back to the same offset within 10 months, then that is regarded as DST.
	 * @throws nothing
	 */
	public hasDst(): boolean {
		switch (this._kind) {
			case TimeZoneKind.Local: return false;
			case TimeZoneKind.Offset: return false;
			case TimeZoneKind.Proper: {
				if (this._hasDst === undefined) {
					this._hasDst = this._calcHasDst();
				}
				return this._hasDst;
			}
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}

	}

	/**
	 * Calculate timezone offset including DST from a UTC time.
	 * @return the offset of this time zone with respect to UTC at the given time, in minutes.
	 */
	public offsetForUtc(offsetForUtc: TimeStruct): number;
	/**
	 * Calculate timezone offset including DST from a UTC time.
	 * @param year
	 * @param month 1-12
	 * @param day
	 * @param hour
	 * @param minute
	 * @param second
	 * @param milli
	 * @return the offset of this time zone with respect to UTC at the given time, in minutes.
	 * @throws timezonecomplete.Argument.Year for invalid year
	 * @throws timezonecomplete.Argument.Month for invalid month
	 * @throws timezonecomplete.Argument.Day for invalid day
	 * @throws timezonecomplete.Argument.Hour for invalid hour
	 * @throws timezonecomplete.Argument.Minute for invalid minute
	 * @throws timezonecomplete.Argument.Second for invalid second
	 * @throws timezonecomplete.Argument.Milli for invalid milliseconds
	 */
	public offsetForUtc(year?: number, month?: number, day?: number, hour?: number, minute?: number, second?: number, milli?: number): number;
	public offsetForUtc(
		a?: TimeStruct | number, month?: number, day?: number, hour?: number, minute?: number, second?: number, milli?: number
	): number {
		const utcTime: TimeStruct = (
			typeof a === "number" ? new TimeStruct({ year: a, month, day, hour, minute, second, milli }) :
			typeof a === "undefined" ? new TimeStruct({}) :
			a
		);
		switch (this._kind) {
			case TimeZoneKind.Local: {
				const date: Date = new Date(Date.UTC(
					utcTime.components.year, utcTime.components.month - 1, utcTime.components.day,
					utcTime.components.hour, utcTime.components.minute, utcTime.components.second, utcTime.components.milli
				));
				return -1 * date.getTimezoneOffset();
			}
			case TimeZoneKind.Offset: {
				return this._offset;
			}
			case TimeZoneKind.Proper: {
				return this.isUtc() ? 0 : this._utcToZoned(utcTime.unixMillis).offsetNanoseconds / 6e10;
			}
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}
	}

	/**
	 * Calculate timezone offset from a zone-local time (NOT a UTC time).
	 * @param localTime the local time
	 * @return the offset of this time zone with respect to UTC at the given time, in minutes.
	 */
	public offsetForZone(localTime: TimeStruct): number;
	/**
	 * Calculate timezone offset from a zone-local time (NOT a UTC time).
	 * @param year local full year
	 * @param month local month 1-12 (note this deviates from JavaScript date)
	 * @param day local day of month 1-31
	 * @param hour local hour 0-23
	 * @param minute local minute 0-59
	 * @param second local second 0-59
	 * @param milli local millisecond 0-999
	 * @return the offset of this time zone with respect to UTC at the given time, in minutes.
	 * @throws timezonecomplete.Argument.Year for invalid year
	 * @throws timezonecomplete.Argument.Month for invalid month
	 * @throws timezonecomplete.Argument.Day for invalid day
	 * @throws timezonecomplete.Argument.Hour for invalid hour
	 * @throws timezonecomplete.Argument.Minute for invalid minute
	 * @throws timezonecomplete.Argument.Second for invalid second
	 * @throws timezonecomplete.Argument.Milli for invalid milliseconds
	 */
	public offsetForZone(year?: number, month?: number, day?: number, hour?: number, minute?: number, second?: number, milli?: number): number;
	public offsetForZone(
		a?: TimeStruct | number, month?: number, day?: number, hour?: number, minute?: number, second?: number, milli?: number
	): number {
		const localTime: TimeStruct = (
			typeof a === "number" ? new TimeStruct({ year: a, month, day, hour, minute, second, milli }) :
			typeof a === "undefined" ? new TimeStruct({}) :
			a
		);
		switch (this._kind) {
			case TimeZoneKind.Local: {
				const date: Date = new Date(
					localTime.components.year, localTime.components.month - 1, localTime.components.day,
					localTime.components.hour, localTime.components.minute, localTime.components.second, localTime.components.milli
				);
				return -1 * date.getTimezoneOffset();
			}
			case TimeZoneKind.Offset: {
				return this._offset;
			}
			case TimeZoneKind.Proper: {
				// note that this normalizes the given date, and takes the first offset if the local time occurs twice
				return this.isUtc() ? 0 : this._localToZoned(localTime, NormalizeOption.Up).offsetNanoseconds / 6e10;
			}
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}
	}

	/**
	 * Note: will be removed in version 2.0.0
	 *
	 * Convenience function, takes values from a Javascript Date
	 * Calls offsetForUtc() with the contents of the date
	 *
	 * @param date the date
	 * @param funcs the set of functions to use: get() or getUTC()
	 */
	public offsetForUtcDate(date: Date, funcs: DateFunctions): number {
		return this.offsetForUtc(TimeStruct.fromDate(date, funcs));
	}

	/**
	 * Note: will be removed in version 2.0.0
	 *
	 * Convenience function, takes values from a Javascript Date
	 * Calls offsetForUtc() with the contents of the date
	 *
	 * @param date the date
	 * @param funcs the set of functions to use: get() or getUTC()
	 */
	public offsetForZoneDate(date: Date, funcs: DateFunctions): number {
		return this.offsetForZone(TimeStruct.fromDate(date, funcs));
	}

	/**
	 * Zone abbreviation at given UTC timestamp e.g. CEST for Central European Summer Time.
	 * Use this for display purposes only: the abbreviations come from the JavaScript environment and can differ between environments.
	 *
	 * @param year Full year
	 * @param month Month 1-12 (note this deviates from JavaScript date)
	 * @param day Day of month 1-31
	 * @param hour Hour 0-23
	 * @param minute Minute 0-59
	 * @param second Second 0-59
	 * @param milli Millisecond 0-999
	 * @param dstDependent (default true) set to false for a DST-agnostic abbreviation, e.g. "ET" instead of "EST" or "EDT"
	 *
	 * @return "local" for local timezone, the offset for an offset zone, or the abbreviation for a proper zone.
	 *         If there is no abbreviation, then the offset is returned e.g. "UTC+0300", or for a DST-agnostic abbreviation the zone name.
	 * @throws nothing
	 */
	public abbreviationForUtc(
		year?: number, month?: number, day?: number, hour?: number, minute?: number, second?: number, milli?: number, dstDependent?: boolean
	): string;
	/**
	 * Zone abbreviation at given UTC timestamp e.g. CEST for Central European Summer Time.
	 * Use this for display purposes only: the abbreviations come from the JavaScript environment and can differ between environments.
	 *
	 * @param utcTime
	 * @param dstDependent (default true) set to false for a DST-agnostic abbreviation, e.g. "ET" instead of "EST" or "EDT"
	 * @throws nothing
	 */
	public abbreviationForUtc(utcTime: TimeStruct, dstDependent?: boolean): string;
	public abbreviationForUtc(
		a?: TimeStruct | number, b?: number | boolean, day?: number, hour?: number, minute?: number, second?: number, milli?: number, c?: boolean
	): string {
		let utcTime: TimeStruct;
		let dstDependent: boolean = true;
		if (typeof a !== "number" && !!a) {
			utcTime = a;
			dstDependent = (b === false ? false : true);
		} else {
			utcTime = new TimeStruct({ year: a, month: b as number, day, hour, minute, second, milli });
			dstDependent = (c === false ? false : true);
		}
		switch (this._kind) {
			case TimeZoneKind.Local: {
				return "local";
			}
			case TimeZoneKind.Offset: {
				return this.toString();
			}
			case TimeZoneKind.Proper: {
				return this._abbreviation(utcTime, dstDependent);
			}
			/* istanbul ignore next */
			default:
				// istanbul ignore next
				return throwError("Assertion", "unknown time zone kind");
		}
	}

	/**
	 * Normalizes non-existing local times by adding a forward offset change.
	 * During a forward standard offset change or DST offset change, some amount of
	 * local time is skipped. Therefore, this amount of local time does not exist.
	 * This function adds the amount of forward change to any non-existing time. After all,
	 * this is probably what the user meant.
	 *
	 * @param localUnixMillis	zone time timestamp as unix milliseconds
	 * @param opt	(optional) Round up or down? Default: up
	 *
	 * @returns	unix milliseconds in zone time, normalized.
	 */
	public normalizeZoneTime(localUnixMillis: number, opt?: NormalizeOption): number;
	/**
	 * Normalizes non-existing local times by adding a forward offset change.
	 * During a forward standard offset change or DST offset change, some amount of
	 * local time is skipped. Therefore, this amount of local time does not exist.
	 * This function adds the amount of forward change to any non-existing time. After all,
	 * this is probably what the user meant.
	 *
	 * @param localTime	zone time timestamp
	 * @param opt	(optional) Round up or down? Default: up
	 *
	 * @returns	time struct in zone time, normalized.
	 */
	public normalizeZoneTime(localTime: TimeStruct, opt?: NormalizeOption): TimeStruct;
	public normalizeZoneTime(localTime: TimeStruct | number, opt: NormalizeOption = NormalizeOption.Up): TimeStruct | number {
		if (this.kind() !== TimeZoneKind.Proper || this.isUtc()) {
			return localTime;
		}
		const zoned = this._localToZoned(typeof localTime === "number" ? new TimeStruct(localTime) : localTime, opt);
		const result = new TimeStruct(zoned.epochMilliseconds + zoned.offsetNanoseconds / 1e6);
		return typeof localTime === "number" ? result.unixMillis : result;
	}

	/**
	 * Get a Temporal.ZonedDateTime for a UTC time. Only for TimeZoneKind.Proper.
	 * @param utcMillis
	 */
	private _utcToZoned(utcMillis: number): any {
		return getTemporal().Instant.fromEpochMilliseconds(utcMillis).toZonedDateTimeISO(this._name);
	}

	/**
	 * Get a Temporal.ZonedDateTime for a local time. Only for TimeZoneKind.Proper.
	 * If the local time occurs twice, this returns the first.
	 * @param localTime
	 * @param opt how to handle non-existing local times
	 */
	private _localToZoned(localTime: TimeStruct, opt: NormalizeOption): any {
		const { year, month, day, hour, minute, second, milli } = localTime.components;
		const temporal = getTemporal();
		return new temporal.PlainDateTime(year, month, day, hour, minute, second, milli)
			.toZonedDateTime(this._name, { disambiguation: opt === NormalizeOption.Down ? "earlier" : "compatible" });
	}

	/**
	 * Implementation of hasDst() for TimeZoneKind.Proper, without caching
	 */
	private _calcHasDst(): boolean {
		// before the first use of time zones
		let current = this._utcToZoned(Date.UTC(1800, 0, 1));
		let offsetBefore: number | undefined; // the offset before `current`
		while (true) {
			const next = current.getTimeZoneTransition("next");
			if (!next) {
				return false;
			}
			if (
				offsetBefore !== undefined
				&& current.offsetNanoseconds > offsetBefore
				&& next.offsetNanoseconds === offsetBefore
				&& next.epochMilliseconds - current.epochMilliseconds <= MAX_DST_MILLIS
			) {
				return true;
			}
			offsetBefore = current.offsetNanoseconds;
			current = next;
		}
	}

	/**
	 * Implementation of abbreviationForUtc() for TimeZoneKind.Proper
	 */
	private _abbreviation(utcTime: TimeStruct, dstDependent: boolean): string {
		if (this.isUtc()) {
			return "UTC";
		}
		const generic = !dstDependent && this.hasDst();
		for (const locale of ABBREVIATION_LOCALES) {
			const key = `${generic ? "shortGeneric" : "short"} ${locale}`;
			if (!this._formatters[key]) {
				this._formatters[key] = new Intl.DateTimeFormat(
					locale,
					// type cast because this TypeScript lib version does not know "shortGeneric" yet
					{ timeZone: this._name, timeZoneName: generic ? "shortGeneric" : "short" } as Intl.DateTimeFormatOptions
				);
			}
			for (const part of this._formatters[key].formatToParts(utcTime.unixMillis)) {
				// if the locale has no abbreviation, we get something like "GMT+2" or "Netherlands Time"
				if (part.type === "timeZoneName" && part.value.match(/^[A-Za-z]{2,5}$/)) {
					return part.value;
				}
			}
		}
		return generic ? this._name : "UTC" + TimeZone.offsetToString(this.offsetForUtc(utcTime)).replace(":", "");
	}

	/**
	 * The time zone identifier (normalized).
	 * Either "localtime", IANA name, or "+hh:mm" offset.
	 * @throws nothing
	 */
	public toString(): string {
		return this.name();
	}

	/**
	 * Convert an offset number into an offset string
	 * @param offset The offset in minutes from UTC e.g. 90 minutes
	 * @return the offset in ISO notation "+01:30" for +90 minutes
	 * @throws Argument.Offset if offset is not a finite number or not within -24 * 60 ... +24 * 60 minutes
	 */
	public static offsetToString(offset: number): string {
		assert(Number.isFinite(offset) && offset >= -24 * 60 && offset <= 24 * 60, "Argument.Offset", `invalid offset ${offset}`);
		const sign = (offset < 0 ? "-" : "+");
		const hours = Math.floor(Math.abs(offset) / 60);
		const minutes = Math.floor(Math.abs(offset) % 60);
		return sign + strings.padLeft(hours.toString(10), 2, "0") + ":" + strings.padLeft(minutes.toString(10), 2, "0");
	}

	/**
	 * String to offset conversion.
	 * @param s	Formats: "-01:00", "-0100", "-01", "Z"
	 * @return offset w.r.t. UTC in minutes
	 * @throws timezonecomplete.Argument.S if s cannot be parsed
	 */
	public static stringToOffset(s: string): number {
		const t = s.trim();
		// easy case
		if (t === "Z") {
			return 0;
		}
		// check that the remainder conforms to ISO time zone spec
		assert(
			t.match(/^[+-]\d$/) || t.match(/^[+-]\d\d$/) || t.match(/^[+-]\d\d(:?)\d\d$/),
			"Argument.S", "Wrong time zone format: \"" + t + "\""
		);
		const sign: number = (t.charAt(0) === "+" ? 1 : -1);
		let hours: number = 0;
		let minutes: number = 0;
		switch (t.length) {
			case 2:
				hours = parseInt(t.slice(1, 2), 10);
				break;
			case 3:
				hours = parseInt(t.slice(1, 3), 10);
				break;
			case 5:
				hours = parseInt(t.slice(1, 3), 10);
				minutes = parseInt(t.slice(3, 5), 10);
				break;
			case 6:
				hours = parseInt(t.slice(1, 3), 10);
				minutes = parseInt(t.slice(4, 6), 10);
				break;
		}
		assert(hours >= 0 && hours < 24, "Argument.S", `Invalid time zone (hours out of range): '${t}'`);
		assert(minutes >= 0 && minutes < 60, "Argument.S", `Invalid time zone (minutes out of range): '${t}'`);
		return sign * (hours * 60 + minutes);
	}


	/**
	 * Time zone cache.
	 */
	private static _cache: Map<string, TimeZone> = new Map<string, TimeZone>();

	/**
	 * Find in cache or create zone
	 * @param name	Time zone name
	 * @throws timezonecomplete.NotFound.Zone if the JavaScript environment doesn't know the zone name
	 * @throws timezonecomplete.NotFound.Temporal if the JavaScript environment does not support Temporal
	 */
	private static _findOrCreate(name: string): TimeZone {
		let result = TimeZone._cache.get(name);
		if (!result) {
			const normalized = TimeZone._normalizeZoneName(name);
			result = TimeZone._cache.get(normalized);
			if (!result) {
				result = new TimeZone(normalized);
				TimeZone._cache.set(normalized, result);
			}
			TimeZone._cache.set(name, result);
		}
		return result;
	}

	/**
	 * Checks the name of an IANA time zone and corrects the case. Other types of names are returned unchanged.
	 * @throws timezonecomplete.NotFound.Zone if the JavaScript environment doesn't know the zone name
	 * @throws timezonecomplete.NotFound.Temporal if the JavaScript environment does not support Temporal
	 */
	private static _normalizeZoneName(name: string): string {
		if (name === "localtime" || name === "UTC" || name.match(/^[+\-\d]/)) {
			return name;
		}
		const temporal = getTemporal();
		let id: string | undefined;
		try {
			id = temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(name).timeZoneId;
		} catch {
			// not found, see below
		}
		// Temporal also takes the zone from a date string, e.g. "UTC" for "T1200Z". Do not accept that as a zone name.
		if (id === undefined || id.toLowerCase() !== name.toLowerCase()) {
			return throwError("NotFound.Zone", `non-existing time zone name '${name}'`);
		}
		return id;
	}

	/**
	 * Normalize a string so it can be used as a key for a cache lookup
	 * @throws Argument.S if s is empty
	 */
	private static _normalizeString(s: string): string {
		const t: string = s.trim();
		assert(t.length > 0, "Argument.S", "Empty time zone string given");
		if (t === "localtime") {
			return t;
		} else if (t === "Z") {
			return "+00:00";
		} else if (TimeZone._isOffsetString(t)) {
			// offset string
			// normalize by converting back and forth
			try {
				return TimeZone.offsetToString(TimeZone.stringToOffset(t));
			} catch (e: any) {
				if (errorIs(e, "Argument.Offset")) {
					e = error("Argument.S", e.message);
				}
				throw e;
			}
		} else {
			// Olsen TZ database name
			return t;
		}
	}

	/**
	 * Returns true iff the first non-whitespace character of s is +, -, or Z
	 * @param s
	 * @throws nothing
	 */
	private static _isOffsetString(s: string): boolean {
		const t = s.trim();
		return (t.charAt(0) === "+" || t.charAt(0) === "-" || t === "Z");
	}
}

/**
 * Checks if a given object is of type TimeZone. Note that it does not work for sub classes. However, use this to be robust
 * against different versions of the library in one process instead of instanceof
 * @param value Value to check
 * @throws nothing
 */
export function isTimeZone(value: any): value is TimeZone {
	return typeof value === "object" && value !== null && value.classKind === "TimeZone";
}
