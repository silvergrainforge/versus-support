# Versus website

This repository contains only the public pages of **Versus: Photo Compare**. The app source code is kept in a separate private repository.

- Home page: <https://silvergrainforge.github.io/versus-support/>, in English, French, German, Spanish, Italian, and Japanese
- Privacy policy: <https://silvergrainforge.github.io/versus-support/privacy.html>
- Support: <https://silvergrainforge.github.io/versus-support/support.html>

The GitHub Pages site deploys from the `site/` directory when changes are pushed to `main`.

## Editing the home page

The home page is generated: edit its layout in `src/template.html` and its texts, prices included, in `src/strings.json`, then run `python3 build.py` and commit what it writes in `site/`. It needs nothing but Python 3. To add a language, add its texts to `src/strings.json` and its images to `site/assets/img/`.

To look at the site before publishing it, run `python3 -m http.server 8000 --directory site` and open <http://localhost:8000/>. The English page opens the page in the browser's language, when there is one, until a language is chosen in the menu.

`privacy.html` and `support.html` are edited by hand, and share `site/assets/style.css`.

## Credits

- The photos of the fox are by Jacob W. Frank, in the public domain, from Wikimedia Commons: [Fox_2042](https://commons.wikimedia.org/wiki/File:Red_fox_on_a_snowbank_%2855105645840%29.jpg) and [Fox_2043](https://commons.wikimedia.org/wiki/File:Red_fox_on_a_snowbank_%282%29_%2855105645805%29.jpg) in the demo, cropped to the same framing.
- The typeface is [Barlow](https://github.com/jpt/barlow), under the SIL Open Font License in `site/assets/fonts/OFL.txt`.
