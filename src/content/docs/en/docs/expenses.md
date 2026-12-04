---
title: 🧾 Logging expenses
description: Scanning receipts with AI, expense fields, tips and taxes, split modes (equal, ratio, manual, by item), attaching images and memos, and editing, filtering, and sharing.
sidebar:
  label: 🧾 Logging expenses
  order: 5
---

Log expenses with the "**+**" at the bottom of the screen. On a trip or in everyday life, just jot down what was paid.

Tap "+" and choose one of two ways:

- **Scan receipt** — take a photo of the receipt and AI reads the store name, date, amount, and items ([see below](#scanning-a-receipt)).
- **Add manually** — enter the amount and other details yourself.

## Expense fields

- **Amount** and **currency** — the currency can be chosen from the project's available currencies.
- **Payer** — who fronted the money (yourself or a member).
- **Members** — who shares this expense.
- **Split mode** — equal, ratio, or manual (see below).
- **Category** — classify by food, transport, etc. (you can add your own [categories](/en/docs/features/#categories)).
- **Title**, **date**, and **memo** — all optional.
- **Image** — attach a receipt or a photo of the place.

For currencies with decimals, such as USD and THB, you can enter amounts with decimals.

To enter several expenses at once, use "**Add another**."

### Tips, taxes, service charges, and fees

With "**Add tip, tax, etc.**", you can record a tip, tax, service charge, or fee separately from the expense amount. Each can be entered as an **amount** or a **%**, and the split is calculated on the **total** (subtotal plus tips, taxes, etc.).

:::note
If you enter tax as a % and there is also a service charge, the tax is applied to the amount including the service charge (such as Thailand's "++").
:::

### Receipts and other images

From "Add image," take a photo with the camera or pick one from your gallery.

:::note
On the Free plan you can attach up to **5 images per project**. Upgrade to Pro for unlimited images.
:::

### Memo

The memo is a free-text field. Beyond a quick note, you can also **save a link to the place you visited** here.

## Scanning a receipt

Just take a photo of a receipt, and AI reads the **store name, date, amount, and items** so you can add it as an expense right away. Receipts from your trip are read in the local currency as they are.

1. Tap "+" at the bottom of the screen and choose "**Scan receipt**."
2. Fit the whole receipt inside the frame and take the photo. To use a photo you already took, choose "**Choose photo**."
3. Check what was read on the "**Review**" screen. Tap the store name, amount, items, and so on to fix them. Choose the project, category, payer, and members here too.
4. Tap "**Add**," or pull the top-right corner of the receipt, to add the expense.

:::tip
Turn on "Attach the receipt image to the expense" to keep the receipt as the expense's image (the same image limit as above applies). "Save to Photos" also saves it to your iPhone's Photos.
:::

If the receipt's currency isn't one of the project's currencies, you can still add it. It is converted to the base currency when settling up ([Currencies and exchange rates](/en/docs/currencies/)).

### Splitting by item

For expenses added from a receipt, you can assign **each item to the people who had it**. On the review screen, under "**Split**," choose "**By item**." Splitting by item is a Pro feature.

- Choose a member at the bottom, then tap their items (tap again to remove).
- Items tapped with "Everyone" selected are split equally among everyone.
- Items with a quantity, such as "×2," can be split into single pieces and assigned to different people.
- If some items are still unassigned, you can split the rest equally and add the expense.
- Any remainder that can't be divided evenly goes to the payer or another member, so the total matches the receipt.

The items and who had what are saved with the expense, so **you can change the assignments later**.

### Number of scans

| | Free | Pro |
| --- | --- | --- |
| Receipt scans | 3 per month | Unlimited |

The scan screen shows how many scans you have left this month. Scans that couldn't read the receipt don't count.

:::note
- Receipt scanning needs an internet connection.
- The first time you use it, we ask for your consent to send the photo to Google's AI (Gemini API) to read it. See the [Privacy Policy](/en/privacy/) for what is sent and how it is handled.
- Check what was read on the review screen before adding the expense. Tap anything that's wrong to fix it.
:::

## Split modes

Choose how an expense is split among members, from three modes. Expenses added from a receipt can also be split [by item](#splitting-by-item) (Pro).

### Equal

Split **evenly** among members.

:::note
Remainders are rounded per member, and each person absorbs the small difference.
:::

### Ratio

Specify a **percentage** per member. Like a couple splitting "60/40," you can allocate based on income or circumstances. The total must add up to **100%**.

### Manual

Specify the **amount each person owes** directly. The remaining amount is shown, so enter figures that add up to the total (exceeding the total shows an error).

## Editing and deleting expenses

You can edit or delete a logged expense anytime. Tap it in the list on the "Expenses" tab.

Expenses added by scanning a receipt can be edited while viewing their items and assignments. Expenses in a settled project, among others, open in the regular edit screen.

## Filtering expenses

On the "Expenses" tab, you can filter by:

- **Settlement status** (settled / unsettled / partially settled)
- **Category**
- **Payer**

## Sharing a single expense

From an expense's detail screen, you can share that one item. When sharing, you can choose whether to include member info and the receipt image, and whether to add a converted amount in a sub-currency.
