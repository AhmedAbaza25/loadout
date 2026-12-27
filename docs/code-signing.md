# Code signing policy

**Today the installer is not signed.** We plan to ask the [SignPath Foundation](https://signpath.org) for a certificate. If it accepts Loadout, this line will hold: *Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).* Windows would then show SignPath Foundation as the publisher.

## Who does what
| Role | Who |
|---|---|
| Committers and reviewers | [AhmedAbaza25](https://github.com/AhmedAbaza25) |
| Approvers | [AhmedAbaza25](https://github.com/AhmedAbaza25) |

A change proposed by anyone else is read and approved by a committer before it goes in. An approver accepts each signing request by hand, for each version. Everyone with a role uses two-factor sign-in on GitHub and on SignPath.

## What is signed
Only two files, both built from this repository: `LoadoutLibrary.exe`, the app, and `Loadout-setup.exe`, the installer. Both carry the product name Loadout and the version. Nothing made by others is signed.

## How a version is made
1. A tag such as `v0.4.0` starts [the build](../.github/workflows/windows.yml) on a machine of GitHub.
2. The tests run, and the app is built from the tagged code with the exact versions in `Cargo.lock` and `package-lock.json`.
3. The app is signed, the installer is packed around it, and the installer is signed.
4. The build installs the result and checks that the app on the disk is the one that was built.

Loadout's own updates have a second signature, made with a key that is not on GitHub. The app checks it before it installs an update.

## Privacy
[What Loadout sends, and where](privacy.md).

## Removing Loadout
Windows Settings, Apps, Installed apps, Loadout, Uninstall.

## Something wrong with a signed file?
Open an [issue](https://github.com/AhmedAbaza25/loadout/issues) here, or tell SignPath at the address on [signpath.org](https://signpath.org).
