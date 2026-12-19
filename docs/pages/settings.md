# Settings

Settings turns the $500 push alert on or off for a device. Two privacy controls are covered here too: hiding amounts and the PIN that guards them. Both live in the top bar.

## Notifications

The **Notifications** switch on `/settings` subscribes **this device** to the $500 alert. See [Home](home.md#the-500-warning) for when the alert fires.

| Switch state | Meaning |
|---|---|
| Off / On | Flip to subscribe or unsubscribe this device. |
| **Blocked** (disabled) | The browser's notification permission was denied. |
| **Unavailable** (disabled) | The browser has no push support, or the server has no VAPID key. |

How turning it on works:

1. The switch asks for permission only when you flip it on. iOS requires a tap for this.
2. It subscribes with the server's public VAPID key.
3. It saves the endpoint and keys with `savePush`. If saving fails, the device unsubscribes again so it isn't left half set up.

> [!NOTE]
> On iPhone, web push only works in the app opened from the Home Screen. In Safari, use **Share → Add to Home Screen** first.

| Rule | Where |
|---|---|
| Endpoint must be `https://`, and every key must be under 1,000 characters | `savePush` |
| A device that answers 404 or 410 is removed | `pushIfCrossed` |
| At most one push per month | `claimAlertMonth` |

## Hide amounts

The eye button in the top bar blurs every amount (the `.amount` class) on every page.

| Action | What happens |
|---|---|
| Hide | One tap. The choice is saved in `localStorage` and applied before the page paints, so amounts never flash on reload. |
| Show | Asks for your PIN, which is checked on the server. |

## PIN

| Rule | Value or function |
|---|---|
| Length | 4 to 8 digits (`validPin`) |
| First use | **Choose a PIN**. Type it twice. `setPin` refuses if a PIN already exists. |
| Storage | `scrypt` with a fresh random salt, stored as `salt:hash` (`hashPin`) |
| Compare | Constant time (`pinMatches`, `timingSafeEqual`) |
| Lockout | `PIN_TRIES = 5` wrong in a row locks it for `PIN_LOCK_MS` (5 minutes) |
| Counting | `addPinFailure` adds one in a single `UPDATE … RETURNING`, so parallel guesses can't all read the same old count |

```mermaid
flowchart TD
  A["Tap eye to show amounts"] --> B{"hasPin()?"}
  B -- No --> C["Choose a PIN, type it twice"]
  C --> D["setPin: validPin, hashPin"]
  D --> SHOW["Amounts shown"]
  B -- Yes --> E["Enter PIN"]
  E --> F{"Locked?"}
  F -- Yes --> L["Too many tries. Try again in N min."]
  F -- No --> G{"pinMatches?"}
  G -- Yes --> R["Reset failures"] --> SHOW
  G -- No --> H["addPinFailure"]
  H --> I{"failures ≥ 5?"}
  I -- Yes --> J["Lock for 5 min"]
  I -- No --> K["Wrong PIN. N tries left."]
```

## Keyboard shortcuts

In the PIN dialog, press Enter to submit and Escape to close.
