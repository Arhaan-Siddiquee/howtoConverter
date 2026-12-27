"""Smoke test a built site with Playwright Chromium, FFmpeg and Pillow."""
from io import BytesIO
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import zipfile
from tempfile import TemporaryDirectory

from PIL import Image
from playwright.sync_api import sync_playwright


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-xerror", "-y", *args], check=True)


def round_trips(page, root):
    (root / "cities.csv").write_text("city,count\nDelhi,20")
    (root / "captions.srt").write_text("1\n00:00:01,050 --> 00:00:02,500\nHello\n")
    with zipfile.ZipFile(root / "folder.zip", "w") as archive:
        archive.writestr("nested/test.txt", "hello")
    page.get_by_label("Input format").select_option("xlsx")
    page.get_by_label("Output format").select_option("csv")
    page.get_by_label("Swap formats").click()
    assert page.get_by_label("Input format").input_value() == "csv"
    for source, target in [
        ("cities.csv", "xlsx"), ("cities.csv", "yaml"), ("captions.srt", "vtt"),
        ("folder.zip", "tgz"), ("photo.png", "avif"), ("photo.png", "pdf"),
        ("note.txt", "odt"), ("sound.wav", "mp4"), ("clip.mp4", "gif")
    ]:
        original = Path(source).suffix[1:]
        page.locator("input[type=file]").set_input_files(root / source)
        if source == "cities.csv" and target == "xlsx":
            assert page.locator(".selected select").input_value() == target
        else:
            page.locator(".selected select").select_option(target)
        for index, ext in enumerate((target, original)):
            if index:
                page.get_by_role("button", name="Convert back to " + original.upper()).click()
            page.get_by_role("button", name="Convert", exact=True).click()
            page.locator("[download], [role=alert]").first.wait_for(timeout=90000)
            assert not page.locator("[role=alert]").count(), page.locator("[role=alert]").inner_text()
            with page.expect_download() as download:
                page.locator("[download]").click()
            assert download.value.suggested_filename.endswith("." + ext)
            path = root / ("result." + ext)
            download.value.save_as(path)
            assert path.stat().st_size
            if ext == "csv":
                assert "Delhi" in path.read_text()
            elif ext == "srt":
                assert "00:00:01,050 --> 00:00:02,500" in path.read_text()
            elif ext == "tgz":
                with tarfile.open(path) as archive:
                    assert archive.extractfile("nested/test.txt").read() == b"hello"
            elif ext == "zip":
                with zipfile.ZipFile(path) as archive:
                    assert archive.read("nested/test.txt") == b"hello"
            elif ext == "txt":
                assert "Hello converter" in path.read_text()
            elif ext in ("mp4", "wav", "gif"):
                ffmpeg("-i", path, "-f", "null", "-")
            elif ext == "png":
                with Image.open(path) as img:
                    assert img.size == (45, 33)
                    img.verify()
        print(source, "via", target, "and back")
        page.get_by_role("button", name="Convert another file").click()


def exercise(page, root):
    Image.new("RGB", (45, 33), "blue").save(root / "photo.JPEG")
    (root / "art.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" width="45" height="33"><rect width="45" height="33" fill="red"/></svg>')
    (root / "note.txt").write_text("Hello converter & friends <txt>")
    ffmpeg("-f", "lavfi", "-i", "testsrc2=size=128x96:rate=12", "-f", "lavfi", "-i",
           "sine=frequency=440", "-t", "1", "-c:v", "libx264", "-c:a", "aac", root / "clip.mp4")
    ffmpeg("-i", root / "clip.mp4", root / "sound.wav")
    cases = [
        ("photo.JPEG", "png webp gif pdf"), ("art.svg", "jpg"),
        ("note.txt", "pdf docx md csv"), ("note.pdf", "txt"), ("note.docx", "txt"),
        ("sound.wav", "mp3 ogg aac m4a flac"), ("sound.mp3", "wav"),
        ("clip.mp4", "webm avi mov mkv mp3"), ("clip.webm", "mp4")
    ]
    picker = page.locator("input[type=file]")
    run = page.get_by_role("button", name="Convert", exact=True)
    for src, outputs in cases:
        for ext in outputs.split():
            picker.set_input_files(root / src)
            page.locator("select").select_option(ext)
            run.click()
            page.locator("[download], [role=alert]").first.wait_for(timeout=90000)
            assert not page.locator("[role=alert]").count(), page.locator("[role=alert]").inner_text()
            with page.expect_download() as download:
                page.locator("[download]").click()
            dest = root / download.value.suggested_filename
            assert dest.suffix == "." + ext
            download.value.save_as(dest)
            data = dest.read_bytes()
            assert data
            if ext in ("png", "jpg", "gif", "webp"):
                with Image.open(BytesIO(data)) as img:
                    assert img.size == (45, 33)
                    assert img.format == ("JPEG" if ext == "jpg" else ext.upper())
                    img.verify()
            elif ext == "pdf":
                assert data.startswith(b"%PDF-")
            elif ext in ("txt", "csv", "md"):
                assert b"Hello converter" in data
            elif ext == "docx":
                assert data.startswith(b"PK")
            else:
                ffmpeg("-i", dest, "-f", "null", "-")
            print(src, "->", dest.name, len(data), "bytes")
            page.get_by_role("button", name="Convert another file").click()
    round_trips(page, root)
    picker.set_input_files({"name": "broken.png", "mimeType": "image/png", "buffer": b"invalid"})
    run.click()
    page.get_by_role("alert").wait_for()
    assert not page.locator("[download]").count()


if __name__ == "__main__":
    with TemporaryDirectory() as directory, sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        tab = browser.new_page()
        tab.goto(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173")
        exercise(tab, Path(directory))
        browser.close()
