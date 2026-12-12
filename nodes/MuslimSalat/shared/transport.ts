import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const BASE_URL = 'https://muslimsalat.com';
export const CREDENTIAL_NAME = 'muslimSalatApi';

/**
 * GET a MuslimSalat API path. The API key is optional: when the node has a MuslimSalat API
 * credential selected, the request is sent with it (X-API-Key header); otherwise it is sent
 * without a key, which the public API accepts.
 */
export async function muslimSalatRequest(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	path: string,
	qs: IDataObject = {},
	itemIndex?: number,
): Promise<unknown> {
	const options: IHttpRequestOptions = {
		method: 'GET',
		url: `${BASE_URL}${path}`,
		qs,
		json: true,
		headers: {
			Accept: 'application/json',
		},
	};

	const hasCredential = Boolean(this.getNode().credentials?.[CREDENTIAL_NAME]);

	try {
		if (hasCredential) {
			return await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL_NAME, options);
		}
		return await this.helpers.httpRequest(options);
	} catch (error) {
		const err = error as { statusCode?: number; httpCode?: string; response?: { status?: number } };
		const status = err.statusCode ?? err.response?.status ?? Number(err.httpCode);
		const message =
			status === 429
				? 'The MuslimSalat API rate limit was reached. Wait a minute and try again, or add a free API key.'
				: undefined;
		throw new NodeApiError(this.getNode(), error as JsonObject, {
			itemIndex,
			...(message ? { message } : {}),
		});
	}
}
