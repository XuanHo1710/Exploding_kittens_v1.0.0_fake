"""Đăng nhập và mở Astral Expedition bằng Chromium không giao diện, để chụp ảnh kiểm tra.

Ví dụ (chạy qua play.sh để có server riêng):
    scripts/expedition/play.sh me 4101 4102 ~/.venvs/webapp-testing/bin/python scripts/expedition/playlib.py /tmp/out

Trong script khác: `from playlib import Game; g = Game(out_dir); g.open(); g.key("KeyD", 800); g.shot("walk"); g.close()`
"""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright


class Game:
    def __init__(self, out: str | Path, size: tuple[int, int] = (1600, 900), name: str | None = None, video: str | Path | None = None) -> None:
        self.out = Path(out)
        self.out.mkdir(parents=True, exist_ok=True)
        self.errors: list[str] = []
        self.name = name or f"T{int(time.time()) % 1000000}"
        self._p = sync_playwright().start()
        # không cửa sổ (headless) và tắt hẳn tiếng
        self._b = self._p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio"])
        opts: dict = {"viewport": {"width": size[0], "height": size[1]}}
        if video:
            opts["record_video_dir"] = str(video)
            opts["record_video_size"] = {"width": size[0] * 7 // 10 // 2 * 2, "height": size[1] * 7 // 10 // 2 * 2}  # nhỏ lại để file nhẹ
        self._ctx = self._b.new_context(**opts)
        self.page = self._ctx.new_page()
        self.page.on("pageerror", lambda e: self.errors.append(f"pageerror: {e}"))
        self.page.on("console", lambda m: self.errors.append(f"console: {m.text}") if m.type == "error" else None)

    def open(self, skip_story: bool = True) -> None:
        pg = self.page
        pg.goto(os.environ.get("WEB_URL", "http://localhost:4102"), wait_until="domcontentloaded")
        pg.get_by_placeholder("VD: Xuân Hồ").fill(self.name)
        pg.get_by_placeholder("••••").first.fill("1234")
        pg.locator("button.primary.big").click()
        pg.get_by_text("Astral Expedition").first.wait_for(timeout=20000)
        pg.get_by_text("Astral Expedition").first.click()
        pg.wait_for_timeout(800)
        for label in ("Chơi ngay", "Vào chơi", "Bắt đầu", "Vào game"):
            b = pg.get_by_role("button", name=label)
            if b.count() and b.first.is_visible():
                b.first.click()
                break
        pg.locator("canvas").first.wait_for(timeout=30000)
        pg.wait_for_timeout(2500)
        if skip_story:
            self.skip()

    def skip(self, tries: int = 25) -> None:
        """Bỏ qua cảnh truyện và hộp gợi ý."""
        for _ in range(tries):
            hit = False
            for label in ("Bỏ qua", "Đã hiểu", "Tiếp tục"):
                b = self.page.get_by_role("button", name=label)
                if b.count() and b.first.is_visible():
                    b.first.click(force=True)
                    hit = True
                    self.page.wait_for_timeout(350)
            if not hit:
                return

    def key(self, code: str, ms: int = 60) -> None:
        self.page.keyboard.down(code)
        self.page.wait_for_timeout(ms)
        self.page.keyboard.up(code)

    def keys(self, codes: list[str], ms: int) -> None:
        for c in codes:
            self.page.keyboard.down(c)
        self.page.wait_for_timeout(ms)
        for c in codes:
            self.page.keyboard.up(c)

    def wait(self, ms: int) -> None:
        self.page.wait_for_timeout(ms)

    def shot(self, name: str) -> Path:
        path = self.out / f"{name}.png"
        self.page.screenshot(path=str(path))
        return path

    def close(self) -> None:
        self._ctx.close()  # đóng context trước để file video được ghi xong
        self._b.close()
        self._p.stop()


if __name__ == "__main__":
    g = Game(sys.argv[1] if len(sys.argv) > 1 else "/tmp/expedition-shots")
    try:
        g.open()
        g.shot("overworld")
        g.keys(["KeyD"], 900)
        g.shot("walk-right")
    finally:
        g.shot("last")
        print("\n".join(g.errors) or "không có lỗi console")
        g.close()
