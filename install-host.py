#!/usr/bin/python3
"""Register the local GitHub CLI helper for an unpacked extension."""

import argparse
import base64
import hashlib
import json
import os
import tempfile
from pathlib import Path


NAME = "com.local.my_pull_requests"
ROOT = Path(__file__).resolve().parent
HOST_DIRECTORY = Path.home() / "Library" / "Application Support" / "Google" / "Chrome" / "NativeMessagingHosts"


def install_file(target, contents, mode):
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temporary:
        temp_path = Path(temporary.name)
        try:
            temporary.write(contents)
            temporary.close()
            temp_path.chmod(mode)
            os.replace(temp_path, target)
        finally:
            temp_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--uninstall", action="store_true")
    args = parser.parse_args()

    target = HOST_DIRECTORY / f"{NAME}.json"
    host = HOST_DIRECTORY / f"{NAME}.py"
    if args.uninstall:
        target.unlink(missing_ok=True)
        host.unlink(missing_ok=True)
        print(f"Removed {target}")
        return

    extension = json.loads((ROOT / "extension" / "manifest.json").read_text())
    public_key = base64.b64decode(extension["key"])
    digest = hashlib.sha256(public_key).hexdigest()[:32]
    extension_id = digest.translate(str.maketrans("0123456789abcdef", "abcdefghijklmnop"))

    manifest = {
        "name": NAME,
        "description": "GitHub CLI helper for My Pull Requests",
        "path": str(host),
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{extension_id}/"],
    }
    HOST_DIRECTORY.mkdir(parents=True, exist_ok=True)
    install_file(host, (ROOT / "native" / "host.py").read_bytes(), 0o700)
    install_file(target, json.dumps(manifest, indent=2).encode("utf-8"), 0o600)

    print(f"Registered the browser helper at {target}")
    print(f"Load this extension in the browser: {ROOT / 'extension'}")


if __name__ == "__main__":
    main()
