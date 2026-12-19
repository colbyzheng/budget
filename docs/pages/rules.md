# Rules

A rule gives imported rows a category based on a word in the description. For example, a "Bus" rule assigns any description containing "bus" to Transport.

## What you see

| Area | What it shows |
|---|---|
| **New rule** | **Description contains…** · **Category** · **Add** |
| **Live preview** | As you type, a count of your transactions that contain the word, and the newest few |
| **Rules** | Your rules as a list, each with a delete button. Shows "No rules yet" when empty. |

On a phone, the two cards stack.

## What you can do

- **Add a rule.** Type a word from the description, such as `Coffee`, pick a category, and click **Add**.
- **Check it first.** The preview shows what the rule would match before you save it.
- **Delete a rule** with its **✕** button.

## Rules

| Rule | Function |
|---|---|
| A rule matches when the description **contains** its word, ignoring case. | `ruleFor` (`src/lib/rules.ts`) |
| Longer words win: "Coffee Roasters" beats "Coffee". | `ruleFor` |
| A rule only fills an **empty** category. It never replaces one you picked. | `categorize` |
| A word needs at least 2 characters and is cut to 60. | `createRule` |
| The preview is read-only and only searches your rows. It waits 250 ms after you stop typing. | `previewRule`, `ruleMatches` |

```mermaid
flowchart LR
  D["Imported row description"] --> H{"Row already has a category?"}
  H -- Yes --> K["Keep it"]
  H -- No --> F["ruleFor(): longest matching word first"]
  F -- Match --> C["Rule's category"]
  F -- None --> S["suggestCategory() from history"]
```

> [!NOTE]
> Rules apply during [Import](import.md). In the + panel, the category comes from `suggestCategory` (your own past entries), not from rules.

| Message | When |
|---|---|
| "Type a word from the description, like …" | The word is shorter than 2 characters |
| "Choose a category." | No category was picked |

## Keyboard shortcuts

Press Enter in the word box to add the rule.
