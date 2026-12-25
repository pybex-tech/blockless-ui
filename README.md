# Daily Updates web

The web app for Daily Updates: field staff post progress on their tasks, managers follow along. Built with Next.js 16, React 19, Tailwind CSS 4 and TypeScript.

**It runs on made-up data.** Nothing is sent to the backend yet. The mock follows the same rules and answers with the same error codes as the Java services in [blockless](https://github.com/pybex-tech/blockless), and it lives entirely in your browser.

## Run it

You need Node 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
```

`npm run build` and `npm start` run it the way it would run in production. `npm run lint` checks the code.

## Look around

The sign-in page lists Rohan, Meera and Sameer: click one to go straight in. To see the sign-in steps, type a number from the table and the code `123456`.

| Person | Role | Number | Sees |
|---|---|---|---|
| Rohan | Employee | +91 55501 04821 | Own tasks, updates and projects |
| Meera | Manager | +91 55501 04102 | Their team: today, updates, map, people, projects |
| Sameer | Admin | +91 55501 00101 | Everyone, plus work hours, holidays and Microsoft 365 |
| Kavya | Employee, first sign-in | +91 55501 07736 | The question about sharing location |

The **Demo** button switches person, resets the data, and shows what happens when the connection is slow, a page doesn't load, a save fails or someone else edited first. It also sets how Microsoft 365 answers.

The clock is fixed to an afternoon on a working day, so the screens have something to show at any hour.

Stand-ins, until the backend is wired: the team map is a drawing, the Microsoft sign-in page is ours, and attached files stay in the browser.

## Pages and the calls behind them

| Page | Calls (names from `src/lib/api/client.ts`) |
|---|---|
| `/sign-in`, `/location-consent` | `auth.sendCode`, `auth.signIn`, `location.me`, `location.consent` |
| `/tasks`, `/tasks/new` | `tasks.list`, `tasks.create`, `projects.members` |
| `/tasks/[taskId]` | `tasks.get`, `change`, `reassign`, `cancel`; `updates.thread`, `comment`, `deleteComment` |
| `/updates`, `/my-updates` | `updates.list` |
| `/updates/new` | `updates.post`; `files.start`, `send`, `complete`, `get`, `link`, `remove` |
| `/today` | `dashboard.teamToday`, `notifications.remind` |
| `/map` | `location.team` |
| `/projects`, `/projects/new`, `/projects/[projectId]` | `projects.list`, `create`, `get`, `change`, `members`, `addMember`, `removeMember` |
| `/people`, `/people/new`, `/people/[personId]` | `people.list`, `add`, `get`, `change`, `inviteAgain`, `deactivate`; `dashboard.personDay`, `location.person` |
| `/notifications`, `/profile/notifications` | `notifications.list`, `markRead`, `markAllRead`, `preferences`, `setPreferences` |
| `/profile`, `/profile/devices` | `people.me`, `location.me`, `setSharing`, `consent`, `deleteHistory`; `auth.sessions`, `endSession`, `signOut` |
| `/organisation` and below | `organisation.get`, `change`; `calendar.holidays`, `setHoliday`, `removeHoliday`, `microsoft`, `connectMicrosoft`, `finishMicrosoft`, `disconnectMicrosoft` |

Backend calls without a screen:

- `POST /v1/location/pings` and `PUT`/`DELETE /v1/notifications/devices/{id}` are for the phone app. It sends the position and receives push messages.
- `GET /v1/integrations/microsoft/callback` is where Microsoft sends the browser. The backend answers it.
- `POST /v1/auth/refresh` belongs in the HTTP client, which renews the session by itself.
- `GET /v1/updates/{id}` isn't needed: lists and threads already carry the whole update.

## Where things are

```
src/app/          Routes. Each page file only sets the title and renders a screen.
src/features/     The screens, one folder per subject.
src/components/   Shared parts: ui/ (buttons, fields, dialogs), shell/ (navigation, access).
src/lib/api/      The contract with the backend: types, the Api interface, and which one is used.
src/lib/mock/     The made-up backend. Goes away.
src/features/demo The demo people and the Demo panel. Goes away.
```

Colours, radii and fonts are set in `src/app/globals.css`.

## Wiring the real backend

1. Write a second `Api` with `fetch`. Each method in `src/lib/api/client.ts` names its HTTP call. `version` goes in `If-Match`, `key` in `Idempotency-Key`, and a failure becomes an `ApiError`. Renew the session here when a token runs out.
2. Export it from `src/lib/api/index.ts`. The screens keep calling the same methods.
3. In `src/lib/session.ts`, read who is signed in from the real session. Decide first where the browser keeps the refresh token; an HTTP-only cookie is the safer choice.
4. Delete `src/lib/mock`, `src/features/demo` and `src/app/(welcome)/demo`, then follow the type errors: `sign-in.tsx` and `gates.tsx` use the demo parts, and `src/lib/clock.ts` can return the plain time.
5. Replace the drawn map in `src/features/team/pune-map.tsx` with a real one.
