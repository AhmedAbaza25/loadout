# Code signing policy

**The setup file is not signed yet**, so Windows may show "unknown publisher". A Microsoft Store version is being prepared, and Microsoft signs that one.

The [build in this repository](../.github/workflows/windows.yml) has the steps for signing with a certificate. They are switched off.

## Who does what
| Role | Who |
|---|---|
| Committers and reviewers | [AhmedAbaza25](https://github.com/AhmedAbaza25) |
| Approvers | [AhmedAbaza25](https://github.com/AhmedAbaza25) |

A change proposed by anyone else is read and approved by a committer before it goes in. An approver decides by hand when a version goes out.

## What would be signed
Only two files, both built from this code: `LoadoutLibrary.exe`, the app, and `Requeue-setup.exe`, the installer (`Loadout-setup.exe` until version 0.3.17). Both carry the product name and the version. Nothing made by others is signed.

## How a version is made
1. The installer is built on a Windows machine of GitHub, with the exact versions in `Cargo.lock` and `package-lock.json`.
2. The SHA-256 of the file is written on the [download page](https://github.com/AhmedAbaza25/loadout/releases/latest), so you can check that yours is the same.
3. The same code is here, with [a build](../.github/workflows/windows.yml) that anyone can run in a copy of this repository.

Requeue's own updates have a second signature, made with a key that is not on GitHub. The app checks it before it installs an update.

## Privacy
[What Requeue sends, and where](privacy.md).

## Removing Requeue
Windows Settings, Apps, Installed apps, Requeue, Uninstall.

## Something wrong with a file?
Open an [issue](https://github.com/AhmedAbaza25/loadout/issues).
