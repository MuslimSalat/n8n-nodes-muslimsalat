# n8n-nodes-muslimsalat

This is an n8n community node. It lets you use [MuslimSalat](https://muslimsalat.com) in your n8n workflows.

MuslimSalat gives Islamic prayer times (Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha), Hijri dates, Ramadan suhoor and iftar times and the Qibla direction for any place in the world. It has been free and in use since 2012. Unless you choose a calculation method, each place gets the timetable its local mosque or authority follows (for example Regent's Park Mosque for London, Umm al-Qura for Makkah), and every answer names that timetable.

The node works without an API key and can be used as a tool by n8n AI agents.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) ·
[Operations](#operations) ·
[Credentials](#credentials) ·
[Compatibility](#compatibility) ·
[Usage](#usage) ·
[Example workflows](#example-workflows) ·
[Resources](#resources) ·
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `n8n-nodes-muslimsalat`.

## Operations

| Resource | Operation | What it returns |
| --- | --- | --- |
| Prayer Time | Get | Prayer times for a place for a day, a week, a month or a year, from today or from a date you give |
| Prayer Time | Get Next | The next prayer (name, local time, exact time with offset, minutes left), the current prayer and today's times |
| Qibla | Get | The Qibla bearing from true north, the compass point, the distance to the Kaaba, a compass image and a live Qibla finder link |
| Ramadan | Get | The calculated start and end of Ramadan, whether it is Ramadan now, today's or the first day's suhoor (Fajr) and iftar (Maghrib), and optionally every day |
| Calculation Method | Get Many | The calculation methods and local timetables you can choose from |

Options for prayer times, the next prayer and Ramadan:

- **Calculation Method**: leave it out (recommended) to use the timetable of the local mosque or authority for the place. Choose one only if you want a specific method, such as ISNA, Muslim World League or Umm al-Qura.
- **Asr School**: leave it out to use the local timetable's own Asr. Both `asr` and `asr_hanafi` are always returned.

Prayer Time > Get also has **Date**, **Full Period** (a week from Monday, the whole month or year), **Include Imsak and Iftar** and **One Item per Day**.

## Credentials

An API key is optional. Requests without a key are answered, but MuslimSalat asks new apps and workflows to send one, and a key gives you your own rate limit.

1. Get a free key at <https://docs.globalquran.com/keys?for=salat>.
2. In n8n, create a **MuslimSalat API** credential and paste the key. n8n tests it against `https://muslimsalat.com/v1/key/check`.
3. Select the credential on the MuslimSalat node. The key is sent in the `X-API-Key` header.

Leave the credential empty to use the node without a key.

## Compatibility

Built with the n8n node CLI (`@n8n/node-cli`) and tested with n8n 2.x on Node.js 22 and later. It has no runtime dependencies.

## Usage

- **Place**: a city or place name ("London", "new york", "Makkah") or coordinates as `latitude,longitude` ("51.5074,-0.1278"). Names are matched loosely, so check `place.name` and `place.countryCode` in the result, and use coordinates when you have them.
- **Times** are local to `place.timezone` and come as text ("6:05 am"). The next prayer also gives the exact time with its offset (`at`) and the minutes left, so you do not need to convert time zones.
- **Ramadan** start and Hijri dates are calculated; local moon sighting can differ by a day.
- **AI agents**: add the node as a tool of an AI Agent node. Let the model fill in Place (for example with `{{ $fromAI('place') }}`) and leave Calculation Method out, so answers follow the local mosque timetable.
- A place that cannot be found stops the node with "Place not found" (or returns the error as data when **Continue On Fail** is on).

## Example workflows

**Daily prayer times message.** Schedule Trigger (every day at 5:00) → MuslimSalat (Prayer Time > Get, Place `London`, Period `Day`) → Slack, Telegram or Email node with a message such as:

```
Prayer times for {{ $json.place.name }} ({{ $json.timetable.name }}):
Fajr {{ $json.days[0].fajr }}, Dhuhr {{ $json.days[0].dhuhr }}, Asr {{ $json.days[0].asr }},
Maghrib {{ $json.days[0].maghrib }}, Isha {{ $json.days[0].isha }}
```

**Reminder before the next prayer.** Schedule Trigger (every 15 minutes) → MuslimSalat (Prayer Time > Get Next) → If node (`{{ $json.next.inMinutes }}` is at most 15) → your chat node with `{{ $json.next.name }} at {{ $json.next.time }}`.

**Monthly timetable to a sheet.** Manual Trigger → MuslimSalat (Prayer Time > Get, Period `Month`, option One Item per Day) → Google Sheets (Append Row).

**AI assistant.** Chat Trigger → AI Agent with the MuslimSalat node as a tool, so questions such as "When is Maghrib in Toronto?" or "Which way is the Qibla from Paris?" are answered from MuslimSalat.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [MuslimSalat API documentation](https://muslimsalat.com/api/)
- [Free API keys](https://docs.globalquran.com/keys?for=salat)
- [MuslimSalat MCP server for AI assistants](https://mcp.muslimsalat.com)

## Version history

### 0.1.0

First release: prayer times (day, week, month, year), next prayer, Qibla, Ramadan and calculation methods; optional API key; usable as an AI agent tool.

## License

[MIT](LICENSE)
