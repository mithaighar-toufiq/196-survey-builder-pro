# #196 Survey Builder Pro - Advanced

**OpinionDesk** - a survey builder in plain HTML, CSS, and JavaScript. Open `index.html` directly in a browser (file:// works). No server, no CDN, no external assets, fonts, images, or APIs. The logo is inline SVG.

Built by MITHAIGHAR TOUFIQ

## Honesty note - demo builder

This is a **demo survey builder**. Surveys and responses are stored only in this browser (localStorage). No survey link is published, no email is sent, and no respondent data leaves this device. The two seeded sample surveys include sample responses that are labelled SAMPLE in the results list and in exports. A banner at the top of the page and the footer repeat this.

## Features

- 2 seeded sample surveys (cafe feedback, work-from-home preferences) with 9 labelled sample responses so analytics are visible immediately
- Survey list with live search, status filter (draft / active / closed), and sorting (newest, title, most responses)
- Builder with four question types: free text, multiple choice (add/remove options), rating scale (1-5 or 1-10), and yes/no
- Add, remove, and reorder questions (move up/down); mark any question required or optional
- Validation with clear errors: title length, at least one question, non-empty question text, at least 2 unique MCQ options, valid rating scale
- Survey status control: only active surveys can be taken; draft and closed surveys show a disabled Take button
- Take-survey mode: radio choices, tappable rating buttons with scale labels, text areas, required-field validation, thank-you screen
- Results analytics per question: MCQ and yes/no counts with percentage bar charts, rating average plus full distribution bars, and a list of text answers; answered/total counts on every question
- Individual response viewer with sample labelling and per-response delete
- Export responses as JSON or CSV (CSV has one row per response, one column per question, proper quote escaping, and a sample/real marker column)
- Export a survey definition as JSON and import it back as a fresh draft (validated, new IDs, no responses)
- Duplicate a survey as a draft (responses are not copied) and delete a survey with its responses after confirmation
- All user text is HTML-escaped before rendering (XSS-safe); localStorage access is guarded with try/catch
- Responsive layout for phone and desktop

## How to use

1. Open `index.html` in any modern browser.
2. Press Take survey on an active sample survey and submit a response.
3. Open Results to see the charts update, then export JSON or CSV.
4. Use Builder (or + New survey) to create your own survey, set it Active, and take it from the list.

## Files

- `index.html` - page structure
- `style.css` - light paper and teal theme
- `script.js` - all logic, seed data, analytics, and localStorage persistence

## Limits

- Single browser only: surveys and responses do not sync or publish anywhere; respondents must use this same browser.
- There is no respondent identity, duplicate-submission protection, or branching/skip logic.
- Clearing browser site data removes everything; use the JSON exports as backups.
