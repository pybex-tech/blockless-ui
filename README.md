# Daily Updates web

The web app for Daily Updates: field staff post progress on their tasks, managers follow along. Built with Next.js 16, React 19, Tailwind CSS 4 and TypeScript. The backend is in [blockless](https://github.com/pybex-tech/blockless).

## Run it

You need Node 20.9 or newer, and the backend running on your machine (see its README).

```bash
npm install
npm run dev      # http://localhost:3000
```

Sign in with a number that was added in the app. The first admin is `+91 55501 00001`. On your own machine no SMS is sent. The backend writes the code to its log instead:

```bash
grep '{code=' .run/identity-service.log | tail -1     # in the backend's folder
```

A number can get 5 codes an hour.

`npm run build` and `npm start` run the app the way it runs in production. `npm run lint` checks the code.

## Settings

Copy `.env.example` to `.env.local` to change these. On a server, set them as environment variables.

| Variable | Needed | What it is |
|---|---|---|
| `API_URL` | On a server | Where the backend's gateway is, `http://localhost:8080` if not set. Use its private address: the gateway limits sign-ins per visitor, and behind a second load balancer all visitors look like one |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | For the map | A key for the Maps JavaScript API. Limit it to your website's address. Without it, the team map page shows only the list |
| `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` | For the map | A map ID from Google Cloud. Without it, Google's test ID is used |

The two Google settings are built in, so set them before `npm run build`.

The backend has two settings for the web app: `web_origins`, so browsers may send files to storage, and `MICROSOFT_RETURN_TO`, the page admins come back to after signing in to Microsoft.

Serve the app over HTTPS. The session cookies don't work without it, except on `localhost` and local network addresses such as `192.168.1.7`, for trying things out. Previews inside an editor may refuse the cookies, so use a normal browser window.

## How it talks to the backend

```
browser  →  /api/v1/…  (this app's server)  →  gateway  →  services
browser  →  file storage, with a link that works for a few minutes
```

- **Tokens stay on the server side.** They are in cookies that scripts on the page can't read. `src/lib/server/gateway.ts` sets them, and `src/app/api/v1` adds the access token to each call.
- **The browser renews the session** shortly before the access token runs out, through `src/app/api/session`. The backend ends a session when a refresh token is used twice, so a lock makes sure only one tab renews at a time (`src/lib/api/http.ts`).
- **After a change, what is on screen loads again** at once, and after 1 and 3 seconds. The backend's services tell each other about changes with a short delay (`src/app/providers.tsx`).

## Where things are

```
src/app/          Routes. Each page file only sets the title and renders a screen.
src/app/api/      The server side: the session, and passing calls on to the backend.
src/features/     The screens, one folder per subject.
src/components/   Shared parts: ui/ (buttons, fields, dialogs), shell/ (navigation, access).
src/lib/api/      Every backend call (client.ts) and what it sends and returns (types.ts).
```

Colours, radii and fonts are set in `src/app/globals.css`.

## Pages and the calls behind them

| Page | Calls in `src/lib/api/client.ts` |
|---|---|
| `/sign-in`, `/location-consent` | `auth.sendCode`, `signIn`; `location.me`, `consent` |
| `/tasks`, `/tasks/new` | `tasks.list`, `create`; `projects.members` |
| `/tasks/[taskId]` | `tasks.get`, `change`, `reassign`, `cancel`; `updates.thread`, `comment`, `deleteComment` |
| `/updates`, `/my-updates` | `updates.list` |
| `/updates/new` | `updates.post`; `files.start`, `send`, `complete`, `get`, `link`, `remove` |
| `/today` | `dashboard.teamToday`, `notifications.remind` |
| `/map` | `location.team` |
| `/projects`, `/projects/new`, `/projects/[projectId]` | `projects.list`, `create`, `get`, `change`, `members`, `addMember`, `removeMember` |
| `/people`, `/people/new`, `/people/[personId]` | `people.list`, `add`, `get`, `change`, `inviteAgain`, `deactivate`; `dashboard.personDay`, `location.person` |
| `/notifications`, `/profile/notifications` | `notifications.list`, `markRead`, `markAllRead`, `preferences`, `setPreferences` |
| `/profile`, `/profile/devices` | `people.me`; `location.me`, `setSharing`, `consent`, `deleteHistory`; `auth.sessions`, `endSession`, `signOut` |
| `/organisation` and below | `organisation.get`, `change`; `calendar.holidays`, `setHoliday`, `removeHoliday`, `microsoft`, `connectMicrosoft`, `finishMicrosoft`, `disconnectMicrosoft` |

Backend calls the web app doesn't use:

- `POST /v1/location/pings` and `PUT`/`DELETE /v1/notifications/devices/{id}` are for the phone app. It sends the position and receives push messages.
- `GET /v1/integrations/microsoft/callback` is where Microsoft sends the browser. The backend answers it.
- `GET /v1/updates/{id}` isn't needed: lists and threads already carry the whole update.
