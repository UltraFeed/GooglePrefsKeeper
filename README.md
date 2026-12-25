# Google Prefs Keeper

Google Prefs Keeper restores your Google Search settings when you browse signed out.
By default, it enables dark mode, disables search personalization, and **turns
SafeSearch off**. To keep your current content filter, set `safeSearch: null`
before running the script for the first time.

## Installation

1. Install a userscript manager in your browser.
2. Open [GooglePrefsKeeper.user.js](./GooglePrefsKeeper.user.js) and select
   **Raw**. If your manager doesn't prompt you to install it, create a new
   userscript, paste the entire file into the editor, and save it.
3. Visit [Google](https://www.google.com/) while signed out. Check the result
   in [Search settings](https://www.google.com/preferences).

Allow Google to store first-party cookies.

## Configuration

Edit the `settings` object near the top of the script. Set any option to `null`
to leave it unchanged. Write `true`, `false`, and `null` without quotes.
Check your settings after updating the script, as your manager may overwrite local edits.

| Setting | Default | Available values |
| --- | --- | --- |
| `theme` | `'dark'` | `'dark'`, `'light'`, or `'device'` to follow the device theme |
| `personalization` | `false` | `true` or `false` |
| `safeSearch` | `'off'` | `'off'`, `'blur'`, or `'filter'` |
| `trending` | `null` | Set to `true` or `false` to control autocomplete with trending searches |
| `newWindow` | `null` | Set to `true` or `false` to control whether results open in a new window |
| `spokenAnswers` | `null` | `true` or `false` |
| `videoPreview` | `null` | Autoplay video previews `'always'`, on `'wifi'` only, or `'never'` |
| `language` | `null` | Display language code, such as `'en'` |
| `region` | `null` | `'ZZ'` for the current region or a country code such as `'US'` |
| `resultLanguages` | `null` | A list such as `['en', 'ru']`. The script includes the display language automatically. |

## How it works

The script checks your preferences when you load the Google homepage, search
results, image search, or selected settings pages on `www.google.com`.
The default configuration typically requires two read requests. If every
setting is `null`, the script makes no requests. It stops if it can't find
a sign-in link on the settings page.

When a value differs, the script sends a save request to Google and reads the
setting again to verify the change. The browser handles cookies. After a
confirmed change, the script may reload the page once if you haven't started typing.

To skip a second check after an automatic reload, the script temporarily stores
the page URL in the tab's `sessionStorage`. This URL may contain your search
query. The script sends no data to third parties.
