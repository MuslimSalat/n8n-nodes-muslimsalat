import type { IDataObject, IExecuteFunctions, ILoadOptionsFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { muslimSalatRequest } from './transport';
import {
	compareDates,
	compassPoint,
	daysBetween,
	formatDate,
	humanDuration,
	isoWithOffset,
	isValidTimeZone,
	kaabaDistanceKm,
	localToInstant,
	parseClock,
	parseDate,
	qiblaBearing,
	todayAt,
	type YMD,
} from './time';

interface DayItem extends IDataObject {
	date_for?: string;
	fajr?: string;
	shurooq?: string;
	dhuhr?: string;
	asr?: string;
	maghrib?: string;
	isha?: string;
	asr_hanafi?: string;
	hijri_date?: string;
	imsak?: string;
	iftar?: string;
}

interface PrayerReply extends IDataObject {
	status_valid?: number | string;
	status_code?: number | string;
	status_description?: string;
	status_error?: IDataObject;
	notice?: string;
	query?: string;
	address?: string;
	city?: string;
	state?: string;
	country?: string;
	country_code?: string;
	latitude?: string | number;
	longitude?: string | number;
	qibla_direction?: string | number;
	prayer_method_id?: string;
	prayer_method_name?: string;
	timezone_name?: string;
	items?: DayItem[];
}

interface MethodEntry extends IDataObject {
	id: string;
	name: string;
}

const PRAYERS: Array<[string, keyof DayItem]> = [
	['Fajr', 'fajr'],
	['Sunrise', 'shurooq'],
	['Dhuhr', 'dhuhr'],
	['Asr', 'asr'],
	['Maghrib', 'maghrib'],
	['Isha', 'isha'],
];

const TIMETABLE_NOTE =
	'Unless a calculation method is chosen, MuslimSalat uses the timetable of the local mosque or authority for the place (timetable.name).';

// ---------- shared ----------

/** Query options a user chose. A calculation method or Asr school is only sent when picked. */
function timetableQuery(options: IDataObject): IDataObject {
	const qs: IDataObject = {};
	const method = String(options.method ?? '').trim();
	if (method) qs.method = method;
	const asr = String(options.asr ?? '').trim();
	if (asr) qs.asr = asr;
	return qs;
}

function locationPath(ctx: IExecuteFunctions, itemIndex: number): string {
	const location = String(ctx.getNodeParameter('location', itemIndex, '')).trim();
	if (!location) {
		throw new NodeOperationError(ctx.getNode(), 'Enter a place name or latitude,longitude', {
			itemIndex,
		});
	}
	return encodeURIComponent(location);
}

async function fetchTimes(
	ctx: IExecuteFunctions,
	itemIndex: number,
	period: string,
	qs: IDataObject,
): Promise<PrayerReply> {
	const path = `/${locationPath(ctx, itemIndex)}/${period}.json`;
	const reply = (await muslimSalatRequest.call(ctx, path, qs, itemIndex)) as PrayerReply;
	checkReply(ctx, reply, itemIndex);
	return reply;
}

function checkReply(ctx: IExecuteFunctions, reply: PrayerReply, itemIndex: number): void {
	if (!reply || typeof reply !== 'object') {
		throw new NodeOperationError(ctx.getNode(), 'The MuslimSalat API sent an unexpected answer', {
			itemIndex,
		});
	}
	if (Number(reply.status_valid) === 1 && Array.isArray(reply.items)) return;
	if (Number(reply.status_code) === 11) {
		throw new NodeOperationError(
			ctx.getNode(),
			'The MuslimSalat API asks this caller to use an API key',
			{
				itemIndex,
				description:
					'Get a free key at https://docs.globalquran.com/keys?for=salat and add it as a MuslimSalat API credential.',
			},
		);
	}
	const detail = reply.status_error
		? Object.values(reply.status_error).map(String).join(' ')
		: (reply.status_description ?? '');
	throw new NodeOperationError(ctx.getNode(), `Place not found: "${reply.query ?? ''}"`, {
		itemIndex,
		description:
			`${detail} Try a different spelling, add the country, or use latitude,longitude.`.trim(),
	});
}

function placeOf(reply: PrayerReply): IDataObject {
	return {
		query: reply.query ?? '',
		name: reply.address ?? '',
		city: reply.city ?? '',
		state: reply.state ?? '',
		country: reply.country ?? '',
		countryCode: reply.country_code ?? '',
		latitude: Number(reply.latitude),
		longitude: Number(reply.longitude),
		timezone: reply.timezone_name ?? '',
	};
}

function timetableOf(reply: PrayerReply): IDataObject {
	return {
		id: reply.prayer_method_id ?? '',
		name: reply.prayer_method_name ?? '',
	};
}

function zoneOf(reply: PrayerReply): string {
	const zone = String(reply.timezone_name ?? '');
	return zone && isValidTimeZone(zone) ? zone : 'UTC';
}

function withNotice(out: IDataObject, reply: PrayerReply): IDataObject {
	if (reply.notice) out.notice = reply.notice;
	return out;
}

function cleanDay(item: DayItem): IDataObject {
	const date = parseDate(String(item.date_for ?? ''));
	const day: IDataObject = { date: date ? formatDate(date) : item.date_for };
	for (const [key, value] of Object.entries(item)) {
		if (key === 'date_for') continue;
		day[key] = value;
	}
	return day;
}

// ---------- prayer times ----------

export async function getPrayerTimes(
	ctx: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject[]> {
	const period = ctx.getNodeParameter('period', itemIndex, 'daily') as string;
	const options = ctx.getNodeParameter('options', itemIndex, {}) as IDataObject;
	const qs = timetableQuery(options);
	const date = String(options.date ?? '').trim();
	if (date) qs.date = date;
	if (options.fullPeriod === true) qs.show_all = '1';
	if (options.ramadanTimes === true) qs.ramadan = '1';

	const reply = await fetchTimes(ctx, itemIndex, period, qs);
	const place = placeOf(reply);
	const timetable = timetableOf(reply);
	const days = (reply.items ?? []).map(cleanDay);

	if (options.splitIntoItems === true) {
		return days.map((day) => withNotice({ ...day, place, timetable }, reply));
	}
	return [
		withNotice(
			{
				place,
				timetable,
				period,
				timezone: reply.timezone_name ?? '',
				qiblaDegrees: Number(reply.qibla_direction),
				days,
			},
			reply,
		),
	];
}

interface PrayerEvent {
	name: string;
	time: string;
	date: YMD;
	instant: number;
}

function eventsOf(days: DayItem[], timeZone: string): PrayerEvent[] {
	const events: PrayerEvent[] = [];
	for (const day of days) {
		const date = parseDate(String(day.date_for ?? ''));
		if (!date) continue;
		for (const [name, key] of PRAYERS) {
			const time = String(day[key] ?? '');
			const minutes = parseClock(time);
			if (minutes === undefined) continue; // near the poles a time may not occur that day
			events.push({ name, time, date, instant: localToInstant(date, minutes, timeZone) });
		}
	}
	return events.sort((a, b) => a.instant - b.instant);
}

function eventOut(event: PrayerEvent, timeZone: string, now: number): IDataObject {
	const minutes = (event.instant - now) / 60000;
	return {
		name: event.name,
		time: event.time,
		date: formatDate(event.date),
		at: isoWithOffset(event.instant, timeZone),
		...(minutes >= 0
			? { inMinutes: Math.round(minutes), in: humanDuration(minutes) }
			: { minutesAgo: Math.round(-minutes) }),
	};
}

export async function getNextPrayer(
	ctx: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject[]> {
	const options = ctx.getNodeParameter('options', itemIndex, {}) as IDataObject;
	const reply = await fetchTimes(ctx, itemIndex, 'weekly', timetableQuery(options));
	const timeZone = zoneOf(reply);
	const now = Date.now();
	const today = todayAt(timeZone, now);
	const days = reply.items ?? [];
	const events = eventsOf(days, timeZone);

	const upcoming = events.findIndex((event) => event.instant > now && event.name !== 'Sunrise');
	if (upcoming < 0) {
		throw new NodeOperationError(
			ctx.getNode(),
			'No later prayer time is available for this place',
			{
				itemIndex,
			},
		);
	}
	const next = events[upcoming];
	let current: PrayerEvent | undefined;
	for (let i = events.length - 1; i >= 0; i--) {
		if (events[i].instant <= now) {
			current = events[i].name === 'Sunrise' ? undefined : events[i];
			break;
		}
	}

	const todayItem =
		days.find((day) => {
			const date = parseDate(String(day.date_for ?? ''));
			return date !== undefined && compareDates(date, today) === 0;
		}) ?? days[0];

	const place = placeOf(reply);
	const timetable = timetableOf(reply);
	const nextOut = eventOut(next, timeZone, now);
	return [
		withNotice(
			{
				place,
				timetable,
				timezone: timeZone,
				now: isoWithOffset(now, timeZone),
				date: formatDate(today),
				next: nextOut,
				current: current ? eventOut(current, timeZone, now) : null,
				today: todayItem ? cleanDay(todayItem) : null,
				summary: `Next prayer in ${place.name}: ${next.name} at ${next.time} (in ${nextOut.in as string}). Timetable: ${timetable.name as string}.`,
			},
			reply,
		),
	];
}

// ---------- Qibla ----------

export async function getQibla(ctx: IExecuteFunctions, itemIndex: number): Promise<IDataObject[]> {
	const reply = await fetchTimes(ctx, itemIndex, 'daily', {});
	const place = placeOf(reply);
	const lat = place.latitude as number;
	const lng = place.longitude as number;
	let bearing = Number(reply.qibla_direction);
	if (!Number.isFinite(bearing)) bearing = qiblaBearing(lat, lng);
	const km = kaabaDistanceKm(lat, lng);
	const city = String(place.city || place.name || place.query);
	return [
		withNotice(
			{
				place,
				bearingDegrees: bearing,
				compassPoint: compassPoint(bearing),
				distanceKm: Math.round(km),
				distanceMiles: Math.round(km * 0.621371),
				reference:
					'Degrees clockwise from true north along the great circle to the Kaaba. A magnetic compass needs the local declination applied.',
				dialImageUrl: `https://muslimsalat.com/qibla_compass/512/${bearing.toFixed(2)}.png?style=astrolabe`,
				liveFinderUrl: `https://muslimsalat.com/code/qibla?city=${encodeURIComponent(city)}`,
				summary: `Qibla from ${place.name as string} is ${Math.round(bearing)} degrees from true north (${compassPoint(bearing)}); the Kaaba is ${Math.round(km).toLocaleString('en-US')} km away.`,
			},
			reply,
		),
	];
}

// ---------- Ramadan ----------

function ramadanDay(item: DayItem, index: number): IDataObject {
	return {
		day: index + 1,
		date: formatDate(parseDate(String(item.date_for ?? '')) as YMD),
		hijriDate: item.hijri_date ?? '',
		imsak: item.imsak ?? '',
		fajr: item.fajr ?? '',
		suhoorEnds: item.fajr ?? '',
		maghrib: item.maghrib ?? '',
		iftar: item.iftar || item.maghrib || '',
	};
}

export async function getRamadan(
	ctx: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject[]> {
	const options = ctx.getNodeParameter('options', itemIndex, {}) as IDataObject;
	const reply = await fetchTimes(ctx, itemIndex, 'ramadan', timetableQuery(options));
	const items = (reply.items ?? []).filter((item) => parseDate(String(item.date_for ?? '')));
	if (items.length === 0) {
		throw new NodeOperationError(ctx.getNode(), 'The MuslimSalat API returned no Ramadan days', {
			itemIndex,
		});
	}
	const timeZone = zoneOf(reply);
	const today = todayAt(timeZone, Date.now());
	const first = parseDate(String(items[0].date_for)) as YMD;
	const last = parseDate(String(items[items.length - 1].date_for)) as YMD;
	const isRamadanNow = compareDates(today, first) >= 0 && compareDates(today, last) <= 0;
	const place = placeOf(reply);
	const timetable = timetableOf(reply);

	const out: IDataObject = {
		place,
		timetable,
		startsOn: formatDate(first),
		endsOn: formatDate(last),
		daysInMonth: items.length,
		today: formatDate(today),
		isRamadanNow,
		firstDay: ramadanDay(items[0], 0),
	};
	if (isRamadanNow) {
		const index = daysBetween(first, today);
		out.ramadanDay = index + 1;
		out.todayTimes = ramadanDay(items[index], index);
		out.summary = `Ramadan day ${index + 1} in ${place.name as string}: suhoor ends ${items[index].fajr ?? ''}, iftar ${(out.todayTimes as IDataObject).iftar as string}.`;
	} else {
		const startsInDays = daysBetween(today, first);
		out.startsInDays = startsInDays;
		out.summary = `Ramadan is expected to begin on ${formatDate(first)} (in ${startsInDays} days) in ${place.name as string}, subject to moon sighting.`;
	}
	if (options.includeDays === true) {
		out.days = items.map(ramadanDay);
	}
	out.notes = [
		'The start of Ramadan follows local moon sighting and can be a day earlier or later than this calculated date.',
		'Suhoor ends at Fajr. Imsak, where it is earlier than Fajr, is only a precaution. Iftar is at Maghrib.',
		TIMETABLE_NOTE,
	];
	return [withNotice(out, reply)];
}

// ---------- calculation methods ----------

export async function fetchMethods(
	ctx: IExecuteFunctions | ILoadOptionsFunctions,
	itemIndex?: number,
): Promise<MethodEntry[]> {
	const reply = await muslimSalatRequest.call(ctx, '/api/methods.json', {}, itemIndex);
	return Array.isArray(reply) ? (reply as MethodEntry[]) : [];
}

export async function getMethods(
	ctx: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject[]> {
	const returnAll = ctx.getNodeParameter('returnAll', itemIndex, false) as boolean;
	const methods = await fetchMethods(ctx, itemIndex);
	if (returnAll) return methods;
	const limit = ctx.getNodeParameter('limit', itemIndex, 50) as number;
	return methods.slice(0, limit);
}
