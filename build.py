#!/usr/bin/env python3
"""Writes the home page of the site in each language of src/strings.json, from src/template.html:

    python3 build.py

English goes to site/index.html, and every other language to a folder of its own, such as site/fr/index.html.
"""

import html
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE_URL = "https://silvergrainforge.github.io/versus-support/"
APP_ID = "6841582636"
DEFAULT = "en"

# Opens the site in the visitor's language, only on the English page and only on arrival: whoever comes from
# another page of the site, or once chose a language in the menu, gets the page they asked for.
REDIRECT = """<script>
      (function () {
        var others = %s, base = new URL(".", location.href).href, chosen = null;
        try { chosen = localStorage.getItem("versus-language"); } catch (error) {}
        if (chosen === "en" || document.referrer.indexOf(base) === 0) return;
        var wanted = (chosen ? [chosen] : navigator.languages || []).map(function (tag) { return tag.slice(0, 2); });
        var first = wanted.filter(function (tag) { return tag === "en" || others.indexOf(tag) >= 0; })[0];
        if (first && first !== "en") location.replace(base + first + "/" + location.search + location.hash);
      })();
    </script>"""


def path(lang):
    return "" if lang == DEFAULT else f"{lang}/"


def main():
    languages = json.loads((HERE / "src/strings.json").read_text(encoding="utf-8"))
    template = (HERE / "src/template.html").read_text(encoding="utf-8")

    for lang, strings in languages.items():
        missing = languages[DEFAULT].keys() ^ strings.keys()
        if missing:
            raise SystemExit(f"{lang}: strings missing or not in {DEFAULT}: {', '.join(sorted(missing))}")
        root = "" if lang == DEFAULT else "../"
        alternates = [
            f'<link rel="alternate" hreflang="{other}" href="{SITE_URL}{path(other)}">' for other in languages
        ] + [f'<link rel="alternate" hreflang="x-default" href="{SITE_URL}">']
        menu = [
            f'<li><a href="{root}{path(other) or "./"}" lang="{other}" hreflang="{other}"'
            f'{" aria-current=" + chr(34) + "page" + chr(34) if other == lang else ""}>{names["language"]}</a></li>'
            for other, names in languages.items()
        ]
        # No line may break before a unit or a French punctuation mark, nor inside "macOS 14".
        strings = {key: re.sub(r" (?=[€%?:!;]|14\b)", "\u00a0", value) for key, value in strings.items()}
        values = {key: html.escape(value) for key, value in strings.items()} | {
            "lang": lang,
            "root": root,
            "site": SITE_URL,
            "url": SITE_URL + path(lang),
            "store_url": f"https://apps.apple.com/{strings['store']}/app/id{APP_ID}?mt=12",
            "alternates": "\n    ".join(alternates),
            "languages": "\n            ".join(menu),
            "redirect": REDIRECT % json.dumps([other for other in languages if other != DEFAULT])
            if lang == DEFAULT
            else "",
        }
        page = re.sub(r"\{\{(\w+)\}\}", lambda match: values[match[1]], template)
        page = re.sub(r"\n[ ]+(?=\n)", "", page)
        output = HERE / "site" / path(lang) / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(page, encoding="utf-8")
        print(output.relative_to(HERE))


if __name__ == "__main__":
    main()
