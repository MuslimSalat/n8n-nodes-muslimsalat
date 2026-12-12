import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { fieldProperties, operationProperties, resourceProperty } from './shared/descriptions';
import {
	fetchMethods,
	getMethods,
	getNextPrayer,
	getPrayerTimes,
	getQibla,
	getRamadan,
} from './shared/operations';

// Programmatic style: "Get Next", "Qibla" and "Ramadan" compute their answer from the API reply
// (time zones, the next event, distance to the Kaaba), which declarative routing cannot express.
export class MuslimSalat implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'MuslimSalat',
		name: 'muslimSalat',
		icon: { light: 'file:../../icons/muslimsalat.svg', dark: 'file:../../icons/muslimsalat.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Islamic prayer times, the next prayer, Qibla direction and Ramadan times for any place from MuslimSalat.com',
		defaults: {
			name: 'MuslimSalat',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'muslimSalatApi',
				required: false,
			},
		],
		properties: [resourceProperty, ...operationProperties, ...fieldProperties],
	};

	methods = {
		loadOptions: {
			async getMethods(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const methods = await fetchMethods(this);
				return methods
					.map((method) => ({
						name: String(method.name),
						value: String(method.id),
						description: String(method.id),
					}))
					.sort((a, b) => a.name.localeCompare(b.name));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let results: IDataObject[];

				if (resource === 'prayerTime' && operation === 'get') {
					results = await getPrayerTimes(this, i);
				} else if (resource === 'prayerTime' && operation === 'getNext') {
					results = await getNextPrayer(this, i);
				} else if (resource === 'qibla' && operation === 'get') {
					results = await getQibla(this, i);
				} else if (resource === 'ramadan' && operation === 'get') {
					results = await getRamadan(this, i);
				} else if (resource === 'calculationMethod' && operation === 'getAll') {
					results = await getMethods(this, i);
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported for "${resource}"`,
						{ itemIndex: i },
					);
				}

				for (const json of results) {
					returnData.push({ json, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				// Both constructors hand back an error that is already of their type.
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
