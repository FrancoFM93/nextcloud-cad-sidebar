# CAD Sidebar Preview for Nextcloud

[Español](README.es.md) · [License](LICENSE)

A lightweight, read-only CAD preview tab inside Nextcloud Files. Select a drawing and inspect it in the sidebar without downloading it manually or opening a full CAD editor. Built by [FrancoFM93](https://github.com/FrancoFM93).

## Supported formats

| Format | Preview method | Scope |
| --- | --- | --- |
| DXF | Canvas rendering of ASCII model-space geometry | Lines, circles, arcs, polylines (including bulges), ellipses; unsupported entities are reported |
| DWG | Indexed embedded PNG; cached Nextcloud PNG fallback | No full DWG parser. CAD Viewer is optional and can generate a cached preview after opening a drawing |
| LXDS | Embedded Model2D EMF thumbnail inside a ZIP container | Supported outline commands rendered in monochrome, including Bézier curves |
| IPT | Inventor Summary Information PNG thumbnail in a compound file | Static saved image, not an interactive 3D model |

The app is for quick **visual identification only**. It does not edit files, calculate dimensions, interpret machining instructions, or validate manufacturing/cutting geometry. Thumbnails may be stale or absent. Always verify the original in the appropriate CAD/CAM application before manufacturing.

## Compatibility

- Nextcloud **35** (the original deployment was tested on 35.0.3).
- Modern browser with Canvas, Blob URLs, and DecompressionStream with `deflate-raw` support.
- Node.js 24+ and npm for building; PHP and the standard Nextcloud runtime for the app.
- Read access to the selected file. The demo Docker installer initially enables the app for an administrator group only.
- CAD Viewer is **optional**, not bundled. Its cached thumbnails depend on the installed app version, file permissions and prior rendering.

The public build uses application ID `cad_sidebar_preview` and version 0.2.0. It is a standalone, generalized version of a working pilot; validate it with a test account before enabling it broadly. It is not an official Nextcloud or Autodesk app.

## Build and install

On a trusted development machine (Linux or WSL; Docker is needed only for the Docker installer):

```bash
git clone https://github.com/FrancoFM93/nextcloud-cad-sidebar.git
cd nextcloud-cad-sidebar
npm ci
npm test
npm run package
```

This builds `dist/cad_sidebar_preview.tar.gz`, including the JavaScript bundle, PHP bootstrap, source, lockfile and dependency notices. No CAD runtime or external cloud account is required.

### Docker (official Nextcloud image)

Run from the Docker host, replacing the container name with your own:

```bash
bash scripts/install-docker.sh nextcloud-app admin
```

The script expects `/var/www/html/custom_apps` and `www-data`. It refuses to overwrite an existing copy, copies only the app directory, validates PHP syntax and enables it for the specified group. For custom images, adapt paths and the web user to your installation.

### Native / manual

Extract the archive in a directory listed in Nextcloud's `apps_paths` configuration. Ensure the app is readable by your web user, and then from the Nextcloud installation directory run:

```bash
sudo -u www-data php occ app:enable --groups=admin cad_sidebar_preview
```

Refresh Files. Select a DXF, DWG, LXDS or IPT file to see the Preview tab. To use a different authorized group, change the group name explicitly. Avoid running both this app and an earlier sidebar-preview pilot that registers the same file actions.

### Update or uninstall

For upgrades, back up the existing app directory and group settings, disable the app via `occ app:disable cad_sidebar_preview`, replace only that app directory with the newly built package, and re-enable for the original authorized groups. Test on copies of drawings. To deactivate without deleting user files, run:

```bash
sudo -u www-data php occ app:disable cad_sidebar_preview
```

Use the corresponding Docker `docker exec -u www-data ...` command if applicable.

## Design

```mermaid
flowchart LR
    A[Nextcloud Files] --> B[Sidebar tab]
    B --> C[Authenticated same-origin WebDAV GET]
    C --> D[Bounded format parser]
    D --> E[Canvas or embedded PNG]
    D -->|DWG without PNG| F[Nextcloud preview endpoint]
    F --> E
```

- PHP registers the Files script; the browser registers a file action and sidebar component.
- On-demand processing of only the selected file, up to 25 MiB.
- No iframe, WebAssembly CAD engine, server conversion process, or external upload.
- Same-origin authenticated GETs; Nextcloud enforces file permissions. The app makes no file-write requests.
- Bounded archive decompression, stream/record checks, PNG size checks, and explicit failure messages.
- English and Spanish interface labels; parser error details are in English.

## Development and testing

```bash
npm ci
npm test
npm run build
```

The automated tests use synthetic inputs for the four formats and malformed-file cases. No customer drawings, company configuration or private infrastructure details are included. The original pilot was validated with real-world samples; the generalized public build should still be tested on your own Nextcloud installation.

See [SECURITY.md](SECURITY.md) for scope and reporting. Contributions for more format variants, accessibility and tests are welcome. Please only submit synthetic or shareable samples.

## License and acknowledgments

AGPL-3.0-or-later. Uses the Nextcloud Files, Auth and Router JavaScript libraries; their respective licenses and notices are included in the generated app package. Format references: Microsoft [MS-EMF](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-emf/) and [MS-CFB](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/), plus independently inspected file-format samples. All product names and trademarks belong to their respective owners.
