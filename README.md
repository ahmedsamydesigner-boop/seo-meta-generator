# SEO Title & Meta — عنوان ووصف الصفحة

A Chrome extension: give it any page URL and it shows what Google currently sees, what is wrong with it, and a better **title and meta description in Arabic and English**, with character counts against the 60 / 155 limits.

![Arabic UI](docs/screenshot-ar.png)
![English UI](docs/screenshot-en.png)

## What it does

- **Reads the page for real.** Fetches the HTML, pulls the `<title>`, `meta description`, every `<h1>` and the word count. If a page blocks a plain fetch (login, bot wall), it falls back to reading the tab you have open.
- **Audit first, then write.** It flags what is actually broken: no title, title over 60 characters, missing or over-long description, no H1 or several, thin content under 300 words.
- **Arabic and English copy.** Both written for their own reader — not a translation — with the main keyword first and a soft call to action, plus 6–8 keyword ideas.
- **Counts you can see.** Each field shows `36 / 60` and turns red past the limit, so nothing gets cut in search results.

## Install

1. `chrome://extensions` → **Developer mode** → **Load unpacked** → this folder.
2. Paste your free Gemini key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) in the ⚙ settings.
3. Open the popup — the current tab's URL is already there — press **اقرأ** then **اقترح عنوان ووصف**.

## Permissions

| Permission | Why |
| --- | --- |
| `host_permissions` for http/https | fetch the page you type in, to read its title and meta tags |
| `activeTab` + `scripting` | fall back to the open tab when a page refuses a plain fetch |
| `storage` | keep your key and model |

## How it was tested

19 automated checks in Chromium with the extension APIs stubbed:

- the tab URL is prefilled, and a page is read by URL (title, description, H1, word count);
- a healthy page reports no issues; a bad page flags long title, missing description, two H1s and thin content, all four at once;
- the suggestion renders in both languages with counts inside the limits, keywords as chips, and copy-all on the clipboard;
- an unreadable URL says so instead of showing a blank panel; a rate-limited key gets its own message; the English UI switches.

**What was stubbed:** the `chrome.*` APIs (this Chrome build no longer loads unpacked extensions in automation) and the Gemini response. The manifest was validated with Chrome's own packer; the live Gemini endpoint and CORS were verified from a browser. Load it in your own Chrome once to confirm the fetch path against a site you care about.

## بالعربي

إضافة كروم: تحط رابط أي صفحة، تشوف العنوان والوصف الحاليين وكل مشاكلهما (عنوان طويل، وصف ناقص، H1 مكرر، محتوى قليل)، وتاخد عنوانًا ووصفًا أفضل بالعربي والإنجليزي مع عدّاد أحرف على حد 60 و155. تقرأ الصفحة بنفسها، ولو الصفحة رفضت القراءة تقرأها من التاب المفتوح.
