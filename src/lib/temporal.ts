/**
 * Copyright(c) 2026 Rogier Schouten
 *
 * Support for conversion from/to the standard JavaScript Temporal API
 */

"use strict";

import { throwError } from "./error";

/**
 * The standard `Temporal.ZonedDateTime` type. This is `any` if your TypeScript configuration does not know Temporal
 * (it is in the `esnext.temporal` lib as of TypeScript 6)
 */
export type TemporalZonedDateTime =
	typeof globalThis extends { Temporal: { ZonedDateTime: { prototype: infer T } } } ? T : any;

/**
 * The standard `Temporal.PlainDateTime` type. This is `any` if your TypeScript configuration does not know Temporal
 * (it is in the `esnext.temporal` lib as of TypeScript 6)
 */
export type TemporalPlainDateTime =
	typeof globalThis extends { Temporal: { PlainDateTime: { prototype: infer T } } } ? T : any;

/**
 * The standard `Temporal.Duration` type. This is `any` if your TypeScript configuration does not know Temporal
 * (it is in the `esnext.temporal` lib as of TypeScript 6)
 */
export type TemporalDuration =
	typeof globalThis extends { Temporal: { Duration: { prototype: infer T } } } ? T : any;

/**
 * The part of `Temporal.ZonedDateTime` that is needed to convert it to a DateTime. Both the standard class
 * and the ones from polyfills have this.
 */
export interface TemporalZonedDateTimeLike {
	readonly epochMilliseconds: number;
	readonly timeZoneId: string;
}

/**
 * The part of `Temporal.PlainDateTime` that is needed to convert it to a DateTime. Both the standard class
 * and the ones from polyfills have this.
 */
export interface TemporalPlainDateTimeLike {
	readonly calendarId: string;
	readonly year: number;
	readonly month: number;
	readonly day: number;
	readonly hour: number;
	readonly minute: number;
	readonly second: number;
	readonly millisecond: number;
	withCalendar(calendar: string): TemporalPlainDateTimeLike;
}

/**
 * The part of `Temporal.Duration` that is needed to convert it to a Duration. Both the standard class
 * and the ones from polyfills have this.
 */
export interface TemporalDurationLike {
	readonly years: number;
	readonly months: number;
	readonly weeks: number;
	readonly days: number;
	readonly hours: number;
	readonly minutes: number;
	readonly seconds: number;
	readonly milliseconds: number;
	readonly microseconds: number;
	readonly nanoseconds: number;
}

/**
 * Returns the global Temporal object. It is looked up on every call, so that a polyfill can be installed at any time.
 * @throws timezonecomplete.NotFound.Temporal if there is no global Temporal object
 */
export function getTemporal(): any {
	const temporal: any = typeof globalThis === "object" ? (globalThis as any).Temporal : undefined;
	if (!temporal) {
		return throwError(
			"NotFound.Temporal",
			"This JavaScript environment does not support Temporal. Use a newer environment (e.g. Node.JS 26), "
			+ "install a polyfill as globalThis.Temporal, or use timezonecomplete version 5"
		);
	}
	return temporal;
}

/**
 * Returns true iff the given value can be used as a `Temporal.ZonedDateTime`
 * @param value
 * @throws nothing
 */
export function isTemporalZonedDateTimeLike(value: any): value is TemporalZonedDateTimeLike {
	return typeof value === "object" && value !== null
		&& typeof value.epochMilliseconds === "number" && typeof value.timeZoneId === "string";
}

/**
 * Returns true iff the given value can be used as a `Temporal.PlainDateTime`
 * @param value
 * @throws nothing
 */
export function isTemporalPlainDateTimeLike(value: any): value is TemporalPlainDateTimeLike {
	return typeof value === "object" && value !== null
		&& typeof value.withCalendar === "function" && typeof value.calendarId === "string"
		&& typeof value.day === "number" && typeof value.hour === "number"
		&& value.timeZoneId === undefined;
}

/**
 * Returns true iff the given value can be used as a `Temporal.Duration`
 * @param value
 * @throws nothing
 */
export function isTemporalDurationLike(value: any): value is TemporalDurationLike {
	return typeof value === "object" && value !== null
		&& [
			"years", "months", "weeks", "days", "hours", "minutes", "seconds", "milliseconds", "microseconds", "nanoseconds"
		].every((field: string): boolean => typeof value[field] === "number");
}
