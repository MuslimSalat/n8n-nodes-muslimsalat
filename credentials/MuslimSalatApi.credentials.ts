import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class MuslimSalatApi implements ICredentialType {
	name = 'muslimSalatApi';

	displayName = 'MuslimSalat API';

	icon: Icon = { light: 'file:../icons/muslimsalat.svg', dark: 'file:../icons/muslimsalat.svg' };

	documentationUrl = 'https://docs.globalquran.com/keys?for=salat';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Your free MuslimSalat API key from https://docs.globalquran.com/keys?for=salat. It is sent in the X-API-Key header.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-API-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://muslimsalat.com',
			url: '/v1/key/check',
			method: 'GET',
		},
	};
}
