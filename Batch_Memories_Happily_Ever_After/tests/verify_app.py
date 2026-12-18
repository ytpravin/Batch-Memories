"""Automated verification suite for Batch Memories: Our Happily Ever After."""

import sys
import threading
import unittest
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import server  # noqa: E402


class BatchMemoriesVerificationTests(unittest.TestCase):
    def test_required_files_exist(self) -> None:
        expected = [
            "index.html",
            "server.py",
            "styles/theme.css",
            "styles/components.css",
            "js/data.js",
            "js/storage.js",
            "js/canvas.js",
            "js/app.js",
        ]
        for rel in expected:
            self.assertTrue((ROOT / rel).is_file(), f"Missing file: {rel}")

    def test_security_rules_no_unsafe_dom_sinks(self) -> None:
        for js_file in (ROOT / "js").glob("*.js"):
            content = js_file.read_text(encoding="utf-8")
            self.assertNotIn("innerHTML", content, f"innerHTML found in {js_file.name}")
            self.assertNotIn("eval(", content, f"eval( found in {js_file.name}")

        app_js = (ROOT / "js" / "app.js").read_text(encoding="utf-8")
        self.assertIn("MAX_IMAGE_BYTES", app_js)

    def test_localhost_http_serving(self) -> None:
        httpd = server.create_server("127.0.0.1", 0)
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()

        try:
            routes = [
                ("/", "text/html"),
                ("/styles/theme.css", "text/css"),
                ("/styles/components.css", "text/css"),
                ("/js/data.js", "application/javascript"),
                ("/js/storage.js", "application/javascript"),
                ("/js/canvas.js", "application/javascript"),
                ("/js/app.js", "application/javascript"),
                ("/assets/albums/album-1/photo-01.jpg", "image/jpeg"),
                ("/assets/albums/album-1/photo-02.jpeg", "image/jpeg"),
                ("/assets/albums/album-2/video-01.mp4", "video/mp4"),
                ("/assets/audio/our-happily-ever-after.wav", "audio/wav"),
            ]
            for path, expected_mime in routes:
                url = f"http://127.0.0.1:{port}{path}"
                with urllib.request.urlopen(url, timeout=5) as resp:
                    self.assertEqual(resp.status, 200)
                    ctype = resp.headers.get("Content-Type", "")
                    self.assertIn(expected_mime, ctype)
                    if expected_mime.startswith("text/"):
                        body = resp.read().decode("utf-8")
                        if path == "/":
                            self.assertIn("Batch Memories:", body)
                            self.assertIn("memories-albums", body)
                            self.assertIn("farewell-audio", body)
                            self.assertIn("memory-wall", body)
                            self.assertIn("letters-board", body)
                            self.assertIn("living-yearbook", body)
                            self.assertIn("lantern-courtyard", body)
                    else:
                        self.assertGreater(len(resp.read()), 0)

            # Confirm old deleted album photo is gone
            self.assertFalse((ROOT / "assets/albums/album-1/photo-01.jpeg").exists())
        finally:
            httpd.shutdown()
            httpd.server_close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
