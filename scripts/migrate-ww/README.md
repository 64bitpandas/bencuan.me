# migrate-ww

Copies every post from [bencuan.substack.com](https://bencuan.substack.com/archive) to
[/blog/whimsical-wednesdays](https://bencuan.me/blog/whimsical-wednesdays), with its images and comments.

```sh
npm install --prefix scripts/migrate-ww

node scripts/migrate-ww/index.mjs            # migrate, reusing cached API responses and images
node scripts/migrate-ww/index.mjs --refresh  # fetch posts, counts and comments again first
node scripts/migrate-ww/verify.mjs           # check the result (and dist/, after a build) against Substack
```

It has its own `package.json`, so the site itself gains no dependencies. Re-running overwrites the generated post
files, so edits made to them by hand will be lost. To download an image again, delete it first.

## What it writes

| Path                                            | Contents                                              |
| ----------------------------------------------- | ----------------------------------------------------- |
| `src/data/whimsical-wednesdays/<slug>/`         | `meta.json`, `body.html` and `comments.json`          |
| `public/img/whimsical-wednesdays/<slug>/`       | Images in the post, as WebP up to 2400px wide, or GIF |
| `public/img/whimsical-wednesdays/thumbnails/`   | Covers for the archive list                           |
| `public/img/whimsical-wednesdays/avatars/`      | Author and commenter avatars                          |
| `public/img/whimsical-wednesdays/embeds/`       | Logos in embedded posts and publications              |
| `public/img/opengraph/whimsical-wednesdays.png` | The newsletter's panda logo, 1200x630                 |
| `src/assets/fonts/spectral/`                    | Spectral, the typeface used for post bodies           |
| `scripts/migrate-ww/.cache/`                    | Raw API responses (ignored by git)                    |

## What it changes in a post

- Removes subscription boxes, subscribe and comment buttons, and image toolbars.
- Points images at local files, and links between posts at their migrated copies.
- Rebuilds image galleries, which Substack otherwise fills in with a script.
- Renders LaTeX to MathML.

YouTube and Spotify embeds still load from those sites.

The pages live in `src/pages/blog/whimsical-wednesdays/`, and are styled by `src/sass/whimsical-wednesdays.scss`.
