# Releasing Scriare

How a new version goes from this repository to the Download button on
[volkankilinc.com](https://volkankilinc.com). Replace `X.Y.Z` with the version
everywhere below.

## 1. Before building

- `package.json` says the new version (`"version": "X.Y.Z"`). The installer
  takes its name from this, so check it first.
- `CHANGELOG.md` has an entry for `vX.Y.Z`.
- The suite passes: `npm test`.

## 2. Build the installer

```
npm run dist
```

This writes `release\Scriare-X.Y.Z-Setup.exe`. Do not rebuild an older
version from newer code: if the code is already ahead of the version you are
releasing, use the installer you built at the time.

## 3. Check it yourself

Run `Scriare-X.Y.Z-Setup.exe`, open Scriare, and confirm the version shown
next to the wordmark on the Welcome screen is `X.Y.Z`.

## 4. Push the code

In GitHub Desktop: commit, then **Push origin**. The release tag is made from
`main` as it is on GitHub, so push before publishing.

## 5. Publish the GitHub release

**Releases → Draft a new release**

| Field | Value |
| --- | --- |
| Tag | `vX.Y.Z`, created on publish |
| Target | `main` |
| Title | `Scriare vX.Y.Z` |
| Notes | the template below |
| Attach | `Scriare-X.Y.Z-Setup.exe` only (no portable `.exe`) |
| Label | **Latest** |

GitHub adds the two source-code archives by itself, so a release shows
three assets.

## 6. Update the download link

1. Point the Download button on volkankilinc.com at
   `https://github.com/volkankilincdesign/scriare/releases/download/vX.Y.Z/Scriare-X.Y.Z-Setup.exe`
2. Redeploy on Vercel.
3. Click your own Download button and confirm it serves `X.Y.Z`.

The old link keeps working and keeps serving the old version, so this step is
never optional.

**To stop editing the link every release:** also attach a copy of the
installer renamed to `Scriare-Setup.exe`, and point the button once at
`https://github.com/volkankilincdesign/scriare/releases/latest/download/Scriare-Setup.exe`.
That URL always serves the release marked Latest.

## 7. Announce

Post the version's Instagram story (the `vX.Y.Z Update Story` design in
Canva: copy the previous one, change the version, the caption and the
animation).

## Release notes template

Same shape every time, no emoji, about 200–250 words, British spelling.

```markdown
**One bold sentence: what this version changes for the writer.**

A short paragraph: what was wrong or missing before, and what this release
is about.

## What's new

- **Bold lead-in:** what it does, in the writer's words.
- **Bold lead-in:** ...
- **Bold lead-in:** ...

Also fixed: one sentence for the small things.

## Upgrading from vA.B.C

Recommended for everyone. (Say so if anything about opening existing stories changed.)

## Download

**[Scriare-X.Y.Z-Setup.exe](https://github.com/volkankilincdesign/scriare/releases/download/vX.Y.Z/Scriare-X.Y.Z-Setup.exe)**: Windows 10/11 (64-bit), installs for your user only, no admin rights needed.
```
