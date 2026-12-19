# Events & Chapters

Events and chapters group transactions by a stretch of time. An **event** is short and has an end date, like a weekend trip. A **chapter** is a longer period, like a summer internship, and can still be going. One transaction can belong to one event and one chapter at the same time.

Events is in the top bar. Chapters is under **More**. Both pages work the same way (`GroupList`, `GroupPage`).

## What you see

### The list (`/events`, `/chapters`)

| Area | Events | Chapters |
|---|---|---|
| Hero | This year's events: total spent | Every chapter: total spent |
| Stats | Events · Biggest · Average | Chapters · Earned · Kept |
| Cards | One per event, newest first. A **Now** badge marks one that's running. | Same |

### One group (`/events/<id>`, `/chapters/<id>`)

| Area | What it shows |
|---|---|
| **Spent / Earned / Kept** | Net spending of the linked rows, income linked to it, and earned − spent |
| **Bars** | Day by day for events, week by week for long chapters |
| **Before** | Linked purchases dated before the start, like a flight booked early. They count in the total but sit in their own **Before** group, not on the days. |
| **Linked** | Every linked row. You can take any of them out. |
| **Add transactions** | A search box of your newest unlinked rows, then **In these dates**: unlinked rows that fall inside the group's dates. Nothing is ticked for you. |

## What you can do

- **Create one.** Click **New event** or **New chapter**, then enter a name, a start date and an end date.
- **Link rows** from the group page. You can also link from the + panel's Event and Chapter fields, or filter Transactions by event or chapter.
- **Unlink rows** from the Linked list.
- **Delete** the group from its page, then confirm. Its transactions stay. They just lose the link (`ON DELETE SET NULL`).

> [!TIP]
> In the + panel, if the date falls inside an event, a new entry starts linked to that event. Change the date to one outside it and the entry moves to the event on the new date, if there is one.

## Rules

| Rule (`createGroup`, `linkToGroup`) | Message |
|---|---|
| A name is required (up to 80 characters). | "Give the event a name, like Tokyo." |
| A start date is required. | "Pick a start date." |
| An event needs an end date. A chapter can leave it empty. | "Pick when the event ends." |
| The end date is on or after the start. | "The end has to be on or after the start." |
| You can link 1 to 500 rows at once. | "Pick between 1 and 500 transactions." |

## How it works

```mermaid
flowchart LR
  G["Group: kind, name, start, end"] --> L["Linked transactions (event_id / chapter_id)"]
  L --> B{"Dated before start?"}
  B -- Yes --> BF["Before group"]
  B -- No --> D["Day or week buckets"]
  BF --> T["Spent = net of all linked"]
  D --> T
```

Spending uses the same `spendingSums` query as Home, scoped to the group, so the totals agree everywhere.

## Keyboard shortcuts

In the event and chapter pickers (the + panel and the filter menu), type to narrow the list, use ↑/↓ to move, Enter to pick and Escape to close.
