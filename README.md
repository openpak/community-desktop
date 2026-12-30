# OpenPak Community desktop

This repository builds the full [Fluxer](https://github.com/fluxerapp/fluxer) desktop client with OpenPak sign-in, branding, Community channels, Calendar, Games, Lobbies and Help videos. The desktop app connects to community.openpak.org. It keeps its own profile and disables upstream updates.

## Preview builds

The Community desktop previews workflow runs on main or by manual dispatch. The Linux job applies the changes to the exact commit in `upstream.txt` and builds the React renderer once. Windows x64, Intel Mac and Apple Silicon jobs compile the native modules, run the upstream package checks and archive each app. The workflow has read-only repository access. It publishes no releases and needs no signing credentials.

Download the matching Community artifact from a successful run under Actions. The archives are development previews without a publisher signature or Apple notarization. They do not update automatically. The [0.1.5 packages](https://github.com/openpak/community-desktop/actions/runs/52766224361) built on Windows x64, Intel Mac and Apple Silicon. The [Windows and Intel Mac checks](https://github.com/openpak/community-desktop/actions/runs/52772800432) passed. GitHub cancelled the Apple Silicon check twice before assigning a runner. The launch workflow now requests macOS 26 for Apple Silicon.

## Build from source

Use a fresh checkout. Run these commands in Bash with Git, Python 3, Node 26, Rust via rustup and the platform build tools described in Fluxer's desktop packaging guide. Windows needs the MSVC build environment. In Git Bash put the directory containing cl.exe first in PATH so Rust uses the Microsoft linker. The native jobs install both fluxer_desktop and fluxer_app dependencies because the account engine imports the shared read-state machine. The workflow tests sign-in routes, channel creation and instance restrictions before bundling. The workflow builds the renderer on Linux because the renderer scripts need a Unix shell.

```sh
git clone --no-checkout https://github.com/fluxerapp/fluxer.git source
git -C source checkout --detach "$(cat upstream.txt)"
bash tool/apply_community_desktop.sh source
```

Follow `.github/workflows/native.yml` for the pinned pnpm and WebAssembly tools, dependency filters, build flags and packaging steps. The desktop-source artifact also contains the patched tree and renderer ready for the native build. No native module checks are disabled.

When updating Fluxer, review the patches and branding substitutions against the new commit and test with a fresh profile. Check that the normal browser sign-in returns to Community and that another instance cannot be selected.

## License

Fluxer and these changes are licensed under AGPL-3.0-or-later. See LICENSE and the upstream source for copyright notices and third-party licenses.

## Desktop launch checks

Run **Check packaged Community 0.1.5** manually in Actions while the corresponding artifacts remain available. The job downloads from the pinned preview run and requires the GitHub artifact digest to match. It checks the packaged icon assets, opens Community on a disposable hosted runner, and waits for the sign-in screen. It supplies the Keep running answer to the first-close dialog, observes Electron's native menu and image updates with synthetic unread events, then checks tray restore, a second launch and Quit. No account is used. This does not verify how the operating system displays icons, authenticated conversations or call quality. For a new preview, update the run ID and expected version together.

## Desktop tray

Build with `tool/apply_community_desktop.sh` to apply the shared Community changes and the desktop-only patches in order. The first close asks whether to keep Community running. A hidden client can display a dot for eligible unread messages or friend requests. The dot clears on disconnect, account change or Do Not Disturb. Mark All Inbox Read and status changes require the active connected account. The client also probes the connection on wake.

The tray captures eligible unread channels and their last message IDs when
the action starts. It skips channels with new messages, remote reads, mutes
or revoked access at confirmation. The renderer rechecks the account and
channel eligibility before each batch of up to 100 acknowledgements. Normal
in-app inbox commands keep the upstream behavior. When rebasing, compare
the batch limit with Fluxer’s `ReadStateCommands.ts`.

The renderer job runs the inbox, close and resume checks against the patched source using simulated accounts. To repeat after installing dependencies, run the following from the repository root.

```sh
node tool/check_desktop_inbox.cjs source
node tool/check_desktop_close.cjs source
node tool/check_desktop_resume.cjs source
```
