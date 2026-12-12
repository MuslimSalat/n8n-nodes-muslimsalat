// Time helpers that only use the built-in Intl API (no runtime dependencies).

export interface YMD {
	year: number;
	month: number;
	day: number;
}

/** Parses an API date such as "2026-12-6" or "2026-12-06". */
export function parseDate(text: string): YMD | undefined {
	const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(text ?? '').trim());
	if (!match) return undefined;
	return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function formatDate(date: YMD): string {
	return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function compareDates(a: YMD, b: YMD): number {
	return Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day);
}

export function daysBetween(from: YMD, to: YMD): number {
	return Math.round(compareDates(to, from) / 86400000);
}

/** Parses an API time such as "6:05 am" or "1:37 pm" into minutes after midnight. */
export function parseClock(text: string): number | undefined {
	const match = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(text ?? '').trim());
	if (!match) return undefined;
	let hours = Number(match[1]);
	const minutes = Number(match[2]);
	const meridiem = match[3]?.toLowerCase();
	if (meridiem === 'am' && hours === 12) hours = 0;
	if (meridiem === 'pm' && hours !== 12) hours += 12;
	return hours * 60 + minutes;
}

function pad(n: number): string {
	return String(Math.abs(n)).padStart(2, '0');
}

export function isValidTimeZone(timeZone: string): boolean {
	try {
		new Intl.DateTimeFormat('en-US', { timeZone });
		return true;
	} catch {
		return false;
	}
}

/** The UTC offset of a time zone at an instant, in minutes (for example 60 for UTC+01:00). */
export function zoneOffsetMinutes(timeZone: string, instant: number): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		timeZoneName: 'longOffset',
	}).formatToParts(new Date(instant));
	const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
	const match = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/.exec(name);
	if (!match) return 0;
	const sign = match[1] === '-' ? -1 : 1;
	return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** The instant (ms since epoch) of a wall-clock time at a place. */
export function localToInstant(date: YMD, minutes: number, timeZone: string): number {
	const asUtc = Date.UTC(date.year, date.month - 1, date.day, 0, minutes);
	const first = zoneOffsetMinutes(timeZone, asUtc);
	let instant = asUtc - first * 60000;
	const second = zoneOffsetMinutes(timeZone, instant);
	if (second !== first) instant = asUtc - second * 60000;
	return instant;
}

/** ISO 8601 text with the place's offset, for example 2026-12-12T15:54:00+00:00. */
export function isoWithOffset(instant: number, timeZone: string): string {
	const offset = zoneOffsetMinutes(timeZone, instant);
	const local = new Date(instant + offset * 60000);
	const sign = offset < 0 ? '-' : '+';
	return (
		`${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}` +
		`T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}` +
		`${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
	);
}

/** Today's date at a place. */
export function todayAt(timeZone: string, instant: number): YMD {
	const offset = zoneOffsetMinutes(timeZone, instant);
	const local = new Date(instant + offset * 60000);
	return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1, day: local.getUTCDate() };
}

export function humanDuration(minutes: number): string {
	const total = Math.max(0, Math.round(minutes));
	const hours = Math.floor(total / 60);
	const rest = total % 60;
	if (hours === 0) return `${rest} min`;
	if (rest === 0) return `${hours} h`;
	return `${hours} h ${rest} min`;
}

// ---------- Qibla ----------

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const EARTH_KM = 6371.0088;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Great-circle bearing from a place to the Kaaba, degrees clockwise from true north. */
export function qiblaBearing(lat: number, lng: number): number {
	const p1 = rad(lat);
	const p2 = rad(KAABA_LAT);
	const dl = rad(KAABA_LNG - lng);
	const y = Math.sin(dl) * Math.cos(p2);
	const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
	const bearing = (deg(Math.atan2(y, x)) + 360) % 360;
	return Math.round(bearing * 100) / 100;
}

export function kaabaDistanceKm(lat: number, lng: number): number {
	const p1 = rad(lat);
	const p2 = rad(KAABA_LAT);
	const dp = p2 - p1;
	const dl = rad(KAABA_LNG - lng);
	const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
	return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

const COMPASS_POINTS = [
	'N',
	'NNE',
	'NE',
	'ENE',
	'E',
	'ESE',
	'SE',
	'SSE',
	'S',
	'SSW',
	'SW',
	'WSW',
	'W',
	'WNW',
	'NW',
	'NNW',
];

export function compassPoint(bearing: number): string {
	return COMPASS_POINTS[Math.round((bearing % 360) / 22.5) % 16];
}
