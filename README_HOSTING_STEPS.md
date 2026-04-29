# Sales Performance Dashboard - Vercel Ready

## 1. Prepare image

Put your logo here:

```text
public/images/LOGO.png
```

The website path is:

```text
/images/LOGO.png
```

Do not use a Windows path like `C:\Data Performance\...` inside React because Vercel cannot read your local computer path.

Optional salesperson images can also be stored in the same folder:

```text
public/images/Sina PO.jpg
```

If a salesperson image is missing, the website will show an automatic avatar.

---

## 2. Prepare Google Sheet

Your Google Sheet must have exactly these tab names:

```text
Data
Target
```

The Apps Script file already contains this Sheet ID:

```text
17Kr7sctmgeXYmwI-BOz_Uk3MK-zCnPRyKQFed3c8fLw
```

---

## 3. Add Apps Script code

Open your Google Sheet, then go to:

```text
Extensions → Apps Script
```

Paste the code from:

```text
google-apps-script.gs
```

Save the Apps Script project.

---

## 4. Deploy Apps Script as Web App

In Apps Script:

```text
Deploy → New deployment → Select type → Web app
```

Use:

```text
Execute as: Me
Who has access: Anyone
```

Click Deploy and copy the Web App URL.

The correct URL looks like this:

```text
https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec
```

The URL you gave earlier is an editor URL and cannot be used by React:

```text
https://script.google.com/u/0/home/projects/.../edit
```

---

## 5. Add environment variable in Vercel

In Vercel:

```text
Project → Settings → Environment Variables
```

Add:

```text
Name: VITE_SHEET_API_URL
Value: https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```

Select Production, Preview, and Development.

Then redeploy the project.

---

## 6. Dashboard calculation

Monthly Target Gauge:

```text
MTD Actual = SUM AMOUNT(USD) where Month = current month
Monthly Target = SUM Monthly_Target of RM_NAME in the selected scope
```

Yearly Target Gauge:

```text
YTD Actual = SUM AMOUNT(USD) where Month <= current month
Yearly Target = Monthly Target × current month number
```

Example: if the current month is April:

```text
Yearly Target = Monthly Target × 4
```

---

## 7. Branch feature

The By Branch section uses:

```text
Code + Branch
```

Example:

```text
007 - BTK
```

Clicking a branch filters the full dashboard to only that branch.
