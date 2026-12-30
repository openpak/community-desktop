# OpenPak Community desktop

This repository builds the full [Fluxer](https://github.com/fluxerapp/fluxer) desktop client with OpenPak sign-in, branding, Community channels, Calendar, Games, Lobbies and Help videos. The desktop app connects to community.openpak.org. It keeps its own profile and disables upstream updates.

## Preview builds

The Community desktop previews workflow runs on main or by manual dispatch. The Linux job applies the changes to the exact commit in `upstream.txt` and builds the React renderer once. Windows x64, Intel Mac and Apple Silicon jobs compile the native modules, run the upstream package checks and archive each app. The workflow has read-only repository access. It publishes no releases and needs no signing credentials.

Download the matching Community artifact from a successful run under Actions. The archives are development previews without a publisher signature or Apple notarization. They do not update automatically. The [0.1.3 launch checks](https://github.com/openpak/community-desktop/actions/runs/52754746965) passed on Windows Server 2025 x64, macOS 15 Apple Silicon and macOS 26 Intel using the [archived previews](https://github.com/openpak/community-desktop/actions/runs/52745959988). The checks reached sign-in, hid the window, restored it with a second launch and quit cleanly. They did not test sign-in approval, tray appearance, live messages, voice, screen sharing or notifications.

## Build from source

Use a fresh checkout. Run these commands in Bash with Git, Python 3, Node 26, Rust via rustup and the platform build tools described in Fluxer's desktop packaging guide. Windows needs the MSVC build environment. In Git Bash put the directory containing cl.exe first in PATH so Rust uses the Microsoft linker. The native jobs install both fluxer_desktop and fluxer_app dependencies because the account engine imports the shared read-state machine. The workflow tests sign-in routes, channel creation and instance restrictions before bundling. The workflow builds the renderer on Linux because the renderer scripts need a Unix shell.

```sh
git clone --no-checkout https://github.com/fluxerapp/fluxer.git source
git -C source checkout --detach "$(cat upstream.txt)"
bash tool/fluxer-views/apply.sh source
```

Follow `.github/workflows/native.yml` for the pinned pnpm and WebAssembly tools, dependency filters, build flags and packaging steps. The desktop-source artifact also contains the patched tree and renderer ready for the native build. No native module checks are disabled.

When updating Fluxer, review the patches and branding substitutions against the new commit and test with a fresh profile. Check that the normal browser sign-in returns to Community and that another instance cannot be selected.

## License

Fluxer and these changes are licensed under AGPL-3.0-or-later. See LICENSE and the upstream source for copyright notices and third-party licenses.

## Desktop launch checks

Run **Check packaged Community 0.1.3** manually in Actions while the corresponding artifacts remain available. The job checks each archive digest against the reviewed preview, opens the packaged application on a disposable hosted runner, waits for the sign-in screen, closes the window, launches the executable again to check that the original window returns, and quits. It uses no player credentials. This checks the window lifecycle only. It does not confirm the tray artwork, notifications, authenticated conversations or call quality. For a new preview, update the run ID, archive hashes and expected version together.
