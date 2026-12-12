import type { INodeProperties } from 'n8n-workflow';

const methodOption: INodeProperties = {
	displayName: 'Calculation Method Name or ID',
	name: 'method',
	type: 'options',
	typeOptions: {
		loadOptionsMethod: 'getMethods',
	},
	default: '',
	description:
		'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	hint: 'Leave this option out to use the local mosque timetable for the place (recommended)',
};

const asrOption: INodeProperties = {
	displayName: 'Asr School',
	name: 'asr',
	type: 'options',
	options: [
		{
			name: 'Standard (Shafi, Maliki, Hanbali)',
			value: 'shafi',
		},
		{
			name: 'Hanafi',
			value: 'hanafi',
		},
	],
	default: 'shafi',
	description:
		'Leave this out to use the Asr rule of the local timetable. Both asr and asr_hanafi are always returned.',
};

export const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{
			name: 'Calculation Method',
			value: 'calculationMethod',
		},
		{
			name: 'Prayer Time',
			value: 'prayerTime',
		},
		{
			name: 'Qibla',
			value: 'qibla',
		},
		{
			name: 'Ramadan',
			value: 'ramadan',
		},
	],
	default: 'prayerTime',
};

export const operationProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['prayerTime'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get prayer times for a place for a day, week, month or year',
				action: 'Get prayer times',
			},
			{
				name: 'Get Next',
				value: 'getNext',
				description: 'Get the next prayer and the time left until it',
				action: 'Get the next prayer',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['qibla'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get the Qibla direction and the distance to the Kaaba from a place',
				action: 'Get the qibla direction',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['ramadan'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get the Ramadan dates with suhoor (Fajr) and iftar (Maghrib) times',
				action: 'Get ramadan times',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['calculationMethod'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'List the calculation methods and local timetables',
				action: 'Get many calculation methods',
			},
		],
		default: 'getAll',
	},
];

export const fieldProperties: INodeProperties[] = [
	{
		displayName: 'Place',
		name: 'location',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. London, or 51.5074,-0.1278',
		description:
			'A city or place name, or coordinates as latitude,longitude. Coordinates are the most precise; check place.name in the result.',
		displayOptions: { show: { resource: ['prayerTime', 'qibla', 'ramadan'] } },
	},
	{
		displayName: 'Period',
		name: 'period',
		type: 'options',
		options: [
			{
				name: 'Day',
				value: 'daily',
			},
			{
				name: 'Week',
				value: 'weekly',
				description: '7 days from the date',
			},
			{
				name: 'Month',
				value: 'monthly',
				description: 'From the date to the end of the month',
			},
			{
				name: 'Year',
				value: 'yearly',
				description: 'From the date to 31 December',
			},
		],
		default: 'daily',
		displayOptions: { show: { resource: ['prayerTime'], operation: ['get'] } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['prayerTime'], operation: ['get'] } },
		options: [
			asrOption,
			methodOption,
			{
				displayName: 'Date',
				name: 'date',
				type: 'string',
				default: '',
				placeholder: 'e.g. 2026-12-28',
				description:
					'First day, as YYYY-MM-DD (also today, tomorrow or yesterday). Default: today at the place.',
			},
			{
				displayName: 'Full Period',
				name: 'fullPeriod',
				type: 'boolean',
				default: false,
				description:
					'Whether a week starts on Monday, a month covers the whole month and a year the whole year, instead of starting at the date',
			},
			{
				displayName: 'Include Imsak and Iftar',
				name: 'ramadanTimes',
				type: 'boolean',
				default: false,
				description:
					'Whether to add imsak and iftar to every day (they are always included on Ramadan days)',
			},
			{
				displayName: 'One Item per Day',
				name: 'splitIntoItems',
				type: 'boolean',
				default: false,
				description:
					'Whether to output one item per day instead of a single item with all the days',
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['prayerTime'], operation: ['getNext'] } },
		options: [asrOption, methodOption],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: { resource: ['ramadan'] } },
		options: [
			asrOption,
			methodOption,
			{
				displayName: 'Include Every Day',
				name: 'includeDays',
				type: 'boolean',
				default: false,
				description: 'Whether to include the times for every day of Ramadan',
			},
		],
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['calculationMethod'], operation: ['getAll'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: ['calculationMethod'], operation: ['getAll'], returnAll: [false] },
		},
	},
];
