# OpenPak Community desktop

This repository builds the full [Fluxer](https://github.com/fluxerapp/fluxer) desktop client with OpenPak sign-in, branding, Community channels, Calendar, Games, Lobbies and Help videos. The desktop app connects to community.openpak.org. It keeps its own profile and disables upstream updates.

Calendar uses one dot per day with matching events when the view is
36rem wide or narrower. Select a day for its agenda. Screen readers
announce the filtered count, and wider views keep the event rows.

Tab into the month once. Arrow keys move by day or week. Home and End
select Monday and Sunday. Page Up and Page Down keep the same date
where possible and stop at the last day of a shorter month. Enter opens
the day and focuses its heading. Back to month returns focus to the date.

## Downloads

[Community downloads](https://github.com/openpak/community-desktop/releases/tag/v2027.1.3)
include desktop 2027.1.3 for Windows x64, Linux x64 and both Mac architectures,
the signed Android 2027.1.3 packages, both source archives and SHA256SUMS.
On iPhone or iPad, [open Community in Safari](https://community.openpak.org/).
Desktop updates are manual. The desktop packages are unsigned and the Mac
apps are not notarized.

## Release version

Set `version.txt` to the Android release name before building. The renderer,
Windows and Mac packages use that value. Linux packaging and launch checks
read the version at the original build commit, including on manual retries.
The workflow run number identifies a job independently of the app version.

The release branch stages a draft only after the native build and launch
checks succeed. Its input manifest pins the build commit, run IDs and
artifact digests. The release script checks the Android filenames against
the desktop version and verifies the Android downloads before packaging.
Keep the previously published tag and downloads intact during upgrades.

## Preview builds

The Community desktop previews workflow runs on main or by manual dispatch. The Linux job applies the changes to the exact commit in `upstream.txt` and builds the React renderer once. Windows x64, Intel Mac and Apple Silicon jobs compile the native modules, run the upstream package checks and archive each app. The workflow has read-only repository access. It publishes no releases and needs no signing credentials.

Download the matching Community artifact from a successful run under Actions. The archives are development previews without a publisher signature or Apple notarization. They do not update automatically. The [0.1.13 packages](https://github.com/openpak/community-desktop/actions/runs/53115139286) built on Windows x64, Intel Mac and Apple Silicon. The [0.1.13 launch checks](https://github.com/openpak/community-desktop/actions/runs/53118025876) passed on all three platforms. Cancel preserved the sign-in window, Keep running hid it, a second launch restored it and Quit ended the process.

### Linux x64

The [0.1.13 Linux preview](https://github.com/openpak/community-desktop/actions/runs/53118025876)
uses the matching desktop-source artifact. For a repeat build, select the successful Community
desktop previews run ID from main and enable linux_only while the source
artifact is retained. The Linux job uses the pinned Fluxer build dependencies,
stock Electron without the optional VA-API patch, and native modules. It
extracts the tarball and checks the version, sign-in screen, tray artwork and
clean exit without a tray host before uploading Community-linux-x64.

In a separate isolated test, the packaged 0.1.11 Linux client signed in,
showed unread DMs while hidden and cleared the badge after a read from
another session. Activating a notification opened the matching DM.
The sender received the reply and a third account was denied access.
This check did not cover production sign-in, calls or delivery after Quit.

For archives with an installer, extract the tarball and run
`bash OpenPak-Community/install-linux.sh` as your desktop user. The installer
requires Python 3, desktop-file-utils and GLib’s `gio` command. It creates a versioned
copy under `~/.local/opt`, adds a menu entry and registers the browser
callback. Quit from the tray before relaunching. An upgrade leaves the old
version in place and saves the previous launcher and link inside the new
directory. Test installation with `bash tests/install-linux.sh` with TMPDIR
pointing to a scratch directory.

## Build from source

Use a fresh checkout. Run these commands in Bash with Git, Python 3, Node 26, Rust via rustup and the platform build tools described in Fluxer's desktop packaging guide. Windows needs the MSVC build environment. In Git Bash put the directory containing cl.exe first in PATH so Rust uses the Microsoft linker. The native jobs install both fluxer_desktop and fluxer_app dependencies because the account engine imports the shared read-state machine. The workflow tests sign-in routes, channel creation and instance restrictions before bundling. The workflow builds the renderer on Linux because the renderer scripts need a Unix shell.

```sh
git clone --no-checkout https://github.com/fluxerapp/fluxer.git source
git -C source checkout --detach "$(cat upstream.txt)"
bash tool/apply_community_desktop.sh source
```

Follow `.github/workflows/native.yml` for the pinned pnpm and WebAssembly tools, dependency filters, build flags and packaging steps. The desktop-source artifact also contains the patched tree and renderer ready for the native build. No native module checks are disabled.

When updating Fluxer, review the patches and branding substitutions against the new commit and test with a fresh profile. Check that the normal browser sign-in returns to Community and that another instance cannot be selected.

## Community server selection

The OpenPak client accepts only the Community origin and its API path as
discovery inputs. The shared discovery parser checks advertised services
before the desktop client can cache a connection. The renderer rechecks
saved settings, including invite, gift, marketing and admin destinations.
External help links and links in messages are separate from server selection.

Run `node tool/fluxer-views/check-creation.cjs source` with NODE_PATH set
to the absolute path of `source/fluxer_app/node_modules`. Pass a saved
public discovery JSON file as a second argument to also check the full
runtime configuration. The check rejects other servers before sending
a discovery request and creates no live channels.

## License

Fluxer and these changes are licensed under AGPL-3.0-or-later. See LICENSE and the upstream source for copyright notices and third-party licenses.

## Desktop launch checks

[Check packaged Community](https://github.com/openpak/community-desktop/actions/workflows/smoke.yml) runs after a successful desktop preview on main. To repeat a check, select **Run workflow** and enter the numeric Actions run ID of the original build. The check accepts only successful main builds from this repository's native workflow. It derives the expected version from the build number and requires the downloaded artifact digest to match. The local selection tests run with `node tests/preview.test.cjs`.

Each platform job verifies packaged icons and opens Community on a disposable hosted runner. It checks sign-in controls, cancels the first close and then chooses Keep running on the next prompt. Synthetic unread events exercise native image and tooltip updates. The job restores the window through the tray, relaunches the app to verify the existing window returns, then chooses Quit. No account is used. This does not verify how the operating system displays icons, authenticated conversations or call quality. A queued or cancelled job leaves that architecture unverified.

For Windows and macOS the packaged test also sends synthetic DMs through the
renderer notification API. It intercepts Electron show and close calls, then
simulates late clicks and a duplicate click. Only the current alert should
restore the window and pass its account and DM route to the renderer once.
This checks app behavior without sending system banners. It does not check
OS permissions or delivery. To rerun against existing downloads, choose
Check packaged Community, enter the preview run ID and enable `skip_linux`.
The `linux_only` option takes precedence if both options are selected.

## Desktop tray

Build with `tool/apply_community_desktop.sh` to apply the shared Community changes and the desktop-only patches in order. The first close asks whether to keep Community running. A hidden client can display a dot for eligible unread messages or friend requests. The dot clears on disconnect, account change or Do Not Disturb. Mark All Inbox Read and status changes require the active connected account. The client also probes the connection on wake.

The three OpenPak tray shortcuts and the first-close dialog use the
current native locale each time the menu or prompt opens. The desktop
overlay supports English, German, Spanish, French, Italian, Japanese,
Korean, Dutch, Polish, Portuguese and Russian. Regional variants share
their language's labels. Other locales use English for these controls.
Run the close check below to exercise every translation, switching languages,
the fallback and the order of the three dialog actions.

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

## Community support links

The OpenPak build sends feedback to [OpenPak Help](https://openpak.org/help)
and uses contact@openpak.org for support. The desktop Help menu links to
[OpenPak Community Desktop](https://github.com/openpak/community-desktop).
After updating the upstream source, run the channel overlay's
`check-community.cjs` against the prepared tree to check these destinations.
The workspace keeps its upstream package name for dependency resolution.
After packaging, the build reads the embedded manifest and checks the
installed name, OpenPak homepage and support contact on Windows, macOS and Linux.
For previews from 0.1.9 onward the launch test also invokes Website, GitHub
and Report issue in the Help menu and checks the URLs before they reach a browser.
Upstream licensing and copyright notices stay in place.
