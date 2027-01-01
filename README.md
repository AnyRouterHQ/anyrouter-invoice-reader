# Invoice reader

> Turns PDFs and photos of invoices into clean rows.

Give it invoices. It reads supplier, date, tax and total through
[AnyRouter](https://anyrouter.dev/?utm_source=github&utm_medium=readme&utm_campaign=anyrouter-invoice-reader), adds one CSV row for each, and tells you when
the numbers do not add up.

```
invoice-0231.pdf
1 row added. Please check: the tax does not match the total.
```

## Run

Needs Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env      # add your AnyRouter key
npm start                 # upload page at http://localhost:3000
npm run read -- invoices/ # or read a folder or files
```

Rows are appended to `data/invoices.csv`, which opens in Excel and Google Sheets.

## What is checked

The `check` column is `ok` or lists what to look at: a missing supplier, date, tax
or total, an impossible date, subtotal plus tax not equal to the total, or line
amounts that do not add up.

## Limits

- Models can misread a blurred photo. `ok` means the numbers agree with each other, not that they were read correctly.
- One invoice per file, at most 5 pages.
- Reading the same file twice adds two rows.
- Invoices are sent to the model provider that AnyRouter routes to. The default is a free vision model, and free models may keep or train on what you send. For real business data, set `ANYROUTER_MODEL` to a provider you trust.
- The server listens on your machine only and has no login.

## Model

The default is `z-ai/glm-4.6v-flash`, a free model on AnyRouter. Set `ANYROUTER_MODEL` to use another. Free models have daily limits and may keep what you send.

## Test

```bash
npm test
```

MIT license.
