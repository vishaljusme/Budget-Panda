#!/usr/bin/env python3
"""Stage a compiled Budget-Panda site and atomically switch the active web root."""
import argparse
import fcntl
import filecmp
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
from html.parser import HTMLParser

PUBLIC = {"_headers", "_redirects", "source-index.json", "budget-panda.json", "brand.webp", "brand.png", "index.html", "mark.svg", "orbit.svg", "panda-mark.webp", "budget-panda.webp", "sample.csv", "setup.sql"}


class Entry(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("type") == "module" and attrs.get("src"):
            self.scripts.append(attrs["src"].removeprefix("./").removeprefix("/"))
        if tag == "link" and attrs.get("rel") in {"stylesheet", "icon", "modulepreload", "preload"}:
            self.links.append(attrs.get("href", "").removeprefix("./").removeprefix("/"))


def inspect_site(source):
    found = set()
    assets = source / "assets"
    if source.is_symlink() or not assets.is_dir() or assets.is_symlink():
        raise ValueError("Choose the compiled dist directory.")
    for item in source.iterdir():
        if item != assets and (item.name not in PUBLIC or item.is_symlink() or not item.is_file()):
            raise ValueError(f"Unexpected file in the public directory: {item.name}")
        if item != assets:
            found.add(Path(item.name))
    for item in assets.iterdir():
        if item.is_symlink() or not item.is_file() or not re.fullmatch(r"[\w.-]+-[\w-]{8,}\.(?:css|js|woff2)", item.name):
            raise ValueError(f"Unexpected asset: {item.name}")
        found.add(Path("assets", item.name))
    entry = Entry()
    entry.feed((source / "index.html").read_text())
    if not entry.scripts or any(Path(src) not in found or not src.startswith("assets/") for src in entry.scripts):
        raise ValueError("The HTML entry must reference a compiled script in assets/.")
    if any(Path(href) not in found for href in entry.links):
        raise ValueError("A stylesheet, icon or preload referenced by index.html is missing.")
    return found


def stage(source, releases, shared, label):
    source = source.resolve(strict=True)
    files = inspect_site(source)
    destination = releases / label
    exists = destination.exists()
    if exists:
        if files != inspect_site(destination) or any(not filecmp.cmp(source / name, destination / name, shallow=False) for name in files):
            raise ValueError("This label already identifies a different build. Choose a new label.")
    for name in files:
        if (shared / name).is_symlink():
            raise ValueError(f"Unexpected link in shared assets: {name}")
        if name.parent.name == "assets" and (shared / name).exists() and not filecmp.cmp(source / name, shared / name, shallow=False):
            raise ValueError(f"Existing immutable asset has different content: {name}")
    with tempfile.TemporaryDirectory(prefix=".stage-", dir=releases) as temp:
        staging = Path(temp) / "site"
        staging.mkdir(mode=0o755)
        (staging / "assets").mkdir(mode=0o755)
        for name in sorted(files):
            output = staging / name
            shutil.copyfile(source / name, output)
            output.chmod(0o644)
            if name.parent.name == "assets" and not (shared / name).exists():
                # Keep an independent copy so corruption of a served asset
                # cannot change the reference used by the activation check.
                with tempfile.NamedTemporaryFile(dir=shared, delete=False) as temp_asset:
                    temporary = Path(temp_asset.name)
                try:
                    shutil.copyfile(output, temporary)
                    temporary.chmod(0o644)
                    os.replace(temporary, shared / name)
                finally:
                    temporary.unlink(missing_ok=True)
        if not exists:
            os.replace(staging, destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path("/srv/budget-panda"))
    commands = parser.add_subparsers(dest="command", required=True)
    stage_cmd = commands.add_parser("stage")
    stage_cmd.add_argument("label")
    stage_cmd.add_argument("dist", type=Path)
    commands.add_parser("activate").add_argument("label")
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}", args.label):
        parser.error("Use a short release label containing letters, numbers, dots, dashes or underscores.")
    os.umask(0o022)
    root = args.root.resolve()
    releases, shared = root / "releases", root / "shared"
    releases.mkdir(parents=True, exist_ok=True)
    (shared / "assets").mkdir(parents=True, exist_ok=True)
    if shared.is_symlink() or (shared / "assets").is_symlink() or releases.is_symlink():
        raise ValueError("Release storage must use real directories.")
    with (root / ".release.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.command == "stage":
            stage(args.dist, releases, shared, args.label)
            print(f"Staged {args.label}.")
        else:
            release = releases / args.label
            for name in inspect_site(release):
                if name.parent.name != "assets":
                    continue
                asset = shared / name
                if asset.is_symlink() or not asset.is_file() or not filecmp.cmp(release / name, asset, shallow=False):
                    raise ValueError(f"Shared asset missing or different: {name}")
            with tempfile.TemporaryDirectory(prefix=".switch-", dir=root) as temp:
                link = Path(temp) / "current"
                link.symlink_to(Path("releases", args.label))
                os.replace(link, root / "current")
            print(f"Active release: {args.label}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        sys.exit(str(error))
