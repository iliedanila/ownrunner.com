# ownrunner.com

Source of [ownrunner.com](https://ownrunner.com) — the home of **OwnRunner**, a native Apple Silicon macOS app for local GitHub Actions CI (ephemeral ARM64 Linux VMs and native host Xcode builds) and sandboxed pull-request code review.

The site is plain HTML and CSS with no build step and no third-party scripts. This repository also hosts OwnRunner’s public distribution assets:

- `appcast.xml` — Sparkle 2 update feed served at `https://ownrunner.com/appcast.xml`
- `linux-image.json` — Latest verified prebuilt ARM64 Linux VM image manifest served at `https://ownrunner.com/linux-image.json`
- GitHub Releases — Signed, notarized `OwnRunner-<version>.dmg` installers with `.sha256` checksums and prebuilt Linux VM image assets (`vmlinuz`, `rootfs.img.gz`, `linux-image.json`)

© 2026 Graph Knowledge S.R.L. OwnRunner is a proprietary application — see the [terms](https://ownrunner.com/terms.html).
