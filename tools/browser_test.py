"""Opens the real app in Chromium and uses it like a student would.

A fake microphone plays a recording of claps with a known echo of 1.10 s.

    pip install playwright && playwright install chromium
    python tools/browser_test.py [folder for screenshots]
"""
import functools
import http.server
import re
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
MAKE_WAV = """
import {simulateClaps} from './js/dsp.js'; import {writeFileSync} from 'node:fs';
const x=simulateClaps({rt:1.1,claps:5,seed:3}),b=Buffer.alloc(44+x.length*2);
b.write('RIFF',0);b.writeUInt32LE(36+x.length*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);
b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);
b.write('data',36);b.writeUInt32LE(x.length*2,40);x.forEach((v,i)=>b.writeInt16LE(Math.max(-1,Math.min(1,v))*32767,44+i*2));
writeFileSync(process.argv[1],b);
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def shot(page, name, **kw):
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=SHOTS / f"{name}.png", **kw)


def echo(page):
    return float(re.search(r"\d\.\d+", page.locator("#headline").inner_text())[0])


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    wav = str(Path(tempfile.mkdtemp()) / "claps.wav")
    subprocess.run(["node", "--input-type=module", "-e", MAKE_WAV, wav], cwd=ROOT, check=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(args=[
            "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
            f"--use-file-for-fake-audio-capture={wav}", "--autoplay-policy=no-user-gesture-required"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="es-MX", permissions=["microphone"])
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        open_view = lambda name: page.evaluate("v => { location.hash = v }", name) or expect(page.locator(f"#v-{name}")).to_be_visible()
        page.goto(url)
        expect(page.locator("#status")).to_contain_text("Ejemplo simulado")

        # The 3D room is really drawn, and turns when dragged.
        picture = lambda: page.evaluate("document.querySelector('#scene').toDataURL()")
        first = picture()
        page.focus("#scene")
        page.keyboard.press("ArrowRight")
        assert picture() != first and len(first) > 5000

        # The example cannot be saved as if it were real.
        open_view("result")
        expect(page.locator("#save")).to_be_hidden()
        open_view("report")
        expect(page.locator("#paper .sample")).to_be_visible()

        # Wrong measurements are explained; cancelling works.
        open_view("home")
        page.fill("#length", "0")
        page.click("#record")
        expect(page.locator("#error")).to_be_visible()
        page.fill("#length", "8")
        page.fill("#name", "Salón 3A")
        page.click("#record")
        page.click("#cancel")
        expect(page.locator("#stage")).to_be_hidden()

        # Measure through the microphone.
        page.click("#record")
        page.wait_for_selector("#stage[data-phase=clap]")
        shot(page, "medir")
        page.wait_for_selector("#v-result:not([hidden])", timeout=30000)
        assert abs(echo(page) - 1.10) < 0.08, echo(page)
        expect(page.locator("#status")).to_contain_text("Medición real")
        print(f"microphone: {echo(page)} s (real 1.10 s)")
        page.click("#save")
        expect(page.locator("#save")).to_be_disabled()

        # The same sound as a file gives the same answer; a text file is explained.
        open_view("home")
        page.set_input_files("#file", str(ROOT / "package.json"))
        expect(page.locator("#error")).to_be_visible()
        errors.clear()  # that one is expected in the console
        page.set_input_files("#file", wav)
        page.wait_for_selector("#v-result:not([hidden])")
        assert abs(echo(page) - 1.10) < 0.08
        page.click("#save")
        print(f"file: {echo(page)} s")

        # Room: choosing a desk, moving the teacher and adding students change the result.
        open_view("room")
        page.locator("#map .d").first.click()
        expect(page.locator("#deskName")).to_have_text("Fila 1, banca 1")
        before = page.locator("#deskInfo").inner_text()
        page.locator("#map .t").focus()
        for _ in range(6):
            page.keyboard.press("ArrowLeft")
        assert page.locator("#deskInfo").inner_text() != before
        page.click("#resetTeacher")
        assert page.locator("#deskInfo").inner_text() == before
        page.locator("#map .t").scroll_into_view_if_needed()
        page.evaluate("scrollBy(0, -200)")
        page.wait_for_timeout(600)
        box = page.locator("#map .t circle").nth(1).bounding_box()
        page.mouse.move(box["x"] + 5, box["y"] + 5)
        page.mouse.down()
        page.mouse.move(box["x"] - 60, box["y"] + 5, steps=5)
        page.mouse.up()
        assert page.locator("#deskInfo").inner_text() != before
        page.click("#resetTeacher")
        full = page.locator("#studentsNote").inner_text()
        page.locator("#students").fill("0")
        assert page.locator("#studentsNote").inner_text() != full
        page.locator("#students").fill("30")
        page.click("[data-side=after]")
        expect(page.locator("#roomText")).to_contain_text("llega clara")

        # Plan: asks for prices, then finds a cheaper plan and respects the budget.
        open_view("plan")
        page.check("input[value=cost]", force=True)
        page.click("#solve")
        expect(page.locator("#planMsg")).to_contain_text("precio")
        page.fill("#p-curtain", "200")
        page.fill("#p-panel", "450")
        page.click("#solve")
        expect(page.locator("#planMsg")).to_be_hidden()
        cost = lambda: int(re.sub(r"\D", "", page.locator("#planOut dd").nth(3).inner_text()))
        cheapest = cost()
        assert "→ 0.6" in page.locator("#planOut dd").first.inner_text() or "→ 0.5" in page.locator("#planOut dd").first.inner_text()
        page.fill("#budget", "3000")
        page.click("#solve")
        expect(page.locator("#planMsg")).to_contain_text("no se llega")
        assert cost() <= 3000 < cheapest
        page.fill("#budget", "")
        page.click("#solve")
        print(f"cheapest plan: ${cheapest}")
        open_view("report")
        assert f"{cheapest:,}" in page.input_value("#letter")
        assert "Salón 3A" in page.locator("#paper").inner_text()
        assert page.locator("#paper .sample").count() == 0
        if SHOTS:
            page.pdf(path=SHOTS / "informe.pdf", format="Letter")

        # Listening: every button plays, and the test can be finished.
        open_view("listen")
        for kind in ("dry", "before", "after"):
            page.click(f"[data-hear={kind}]")
            expect(page.locator(f"[data-hear={kind}]")).to_have_class("on")
        page.click("[data-hear=after]")
        page.click("#own")
        expect(page.locator("#voiceNote")).to_contain_text("ahora suena tu voz", timeout=12000)
        page.click("#testStart")
        for n in range(1, 13):
            expect(page.locator("#test .strong")).to_contain_text(f"Frase {n} de 12")
            page.locator("#test .choices button").first.click()
        expect(page.locator("#test")).to_contain_text("Como está:", timeout=5000)
        print("listening test:", page.locator("#test").inner_text())

        # Noise light: learns the silence, then reacts to the claps.
        open_view("noise")
        page.click("#noiseToggle")
        expect(page.locator("#board")).to_have_attribute("data-level", re.compile("ok|near|over"), timeout=15000)
        open_view("school")

        # School: two measurements of one room are compared; backup survives a wipe.
        expect(page.locator("#saved li")).to_have_count(1)
        expect(page.locator("#saved")).to_contain_text("Sin cambio claro")
        with page.expect_download() as d:
            page.click("#csv")
        table = Path(d.value.path()).read_text(encoding="utf-8-sig")
        assert table.count("Salón 3A") == 2 and "rt_1000hz" in table
        with page.expect_download() as d:
            page.click("#backup")
        backup = d.value.path()
        for _ in range(2):
            page.locator("#saved button").nth(1).click()
        expect(page.locator("#schoolEmpty")).to_be_visible()
        page.set_input_files("#restore", str(ROOT / "package.json"))
        expect(page.locator("#schoolMsg")).to_contain_text("no es un respaldo")
        page.set_input_files("#restore", backup)
        expect(page.locator("#saved li")).to_have_count(1)
        page.locator("#saved button").first.click()
        assert abs(echo(page) - 1.10) < 0.08

        # Works after a reload without internet.
        page.wait_for_function("navigator.serviceWorker.controller !== null")
        ctx.set_offline(True)
        page.goto(url + "#school")
        page.reload()
        expect(page.locator("#saved li")).to_have_count(1)
        ctx.set_offline(False)
        print("offline: ok")

        # English, and no sideways scrolling on any screen or width.
        page.click("#lang")
        views = ["home", "result", "room", "plan", "listen", "noise", "school", "report", "method"]
        for width in (320, 390, 768, 1280):
            page.set_viewport_size({"width": width, "height": 800})
            for name in views:
                open_view(name)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, name)
                if width in (390, 1280):
                    page.wait_for_timeout(200)
                    shot(page, f"{name}-{width}", full_page=True)
        assert not errors, errors
        browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
