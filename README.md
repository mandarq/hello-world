# Coworking Room Tracker

A lightweight web app for tracking a single conference room in a coworking space.

## What it does

- Shows whether the room is currently **Available** or **Busy**.
- Stores room bookings in the browser using `localStorage`.
- Prevents overlapping bookings.
- Lets you save a room name and room email address.
- Generates an `.ics` calendar event file that can include the room email as a resource attendee.
- Gives coworkers a simple checklist for booking the room from their normal calendar app.

## Why the room email matters

If you want the room to appear as busy in Google Calendar or Outlook, the room should usually have its own email/resource calendar such as:

- `conference-room@yourcoworking.com`
- `sunlight-room@yourcoworking.com`

Then coworkers can add that email to their invites. In many calendar systems, once the room resource accepts the event, the room will show as busy during that time.

## Run it locally

Because this app is just static files, you can open `index.html` directly in a browser, or serve it locally:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Files

- `index.html` – UI structure
- `styles.css` – visual design and responsive layout
- `app.js` – booking logic, local persistence, busy/free status, and ICS generation
