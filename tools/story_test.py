"""Walks through the story page (historia/) in Chromium: phone, desktop, rotation,
reduced motion, no WebGL and keyboard. Usage: python tools/story_test.py"""
import functools, http.server, re, threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/historia/index.html"
    with sync_playwright() as p:
        gl = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        errors = []

        def new_page(browser, w, h, **kw):
            page = browser.new_context(viewport={"width": w, "height": h}, **kw).new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page.goto(url)
            page.wait_for_timeout(800)
            return page

        fits = lambda page: page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        go = lambda page, sel, t: (page.evaluate("""([s, t]) => { const e = document.querySelector(s); scrollTo({ top: e.offsetTop + t * (e.offsetHeight - innerHeight), behavior: 'instant' }) }""", [sel, t]), page.wait_for_timeout(1100))
        shown = lambda page, sel: page.evaluate("s => [...document.querySelectorAll(s)].map(e => +getComputedStyle(e).opacity)", sel)

        for w, h in ((320, 640), (360, 740), (768, 1024), (1366, 768)):
            page = new_page(gl, w, h, locale="es-MX")
            assert fits(page), w
            # Pinned scenes: exactly one step is readable at each stop, forwards and backwards.
            for sel, steps, stops in ((".vuelo", ".tramos li", (.08, .5, .97)), (".escena", ".pasos li", (.1, .37, .63, .95)), (".viaje", ".paradas li", (.12, .45, .68, .95)), (".celular", ".funciones li", (.1, .33, .56, .79, .97))):
                n = len(stops)
                for k in [*range(n), *range(n - 2, -1, -1)]:
                    go(page, sel, stops[k])
                    values = shown(page, steps)
                    assert values[k] > .95 and sum(values) < 1.1, (w, sel, k, values)
            go(page, ".vuelo", 1)
            page.wait_for_function("performance.getEntriesByType('resource').filter(r => /vuelo\\/[lp]\\d/.test(r.name)).length >= 30", timeout=30000)
            assert page.inner_text("#metros") == "6.6"  # same path as the Blender camera
            go(page, ".crece", 1)
            assert shown(page, ".sobre")[0] > .95
            go(page, ".pruebas", 1)
            page.close()
            print(w, "scroll ok")

        # The 3D room loads only when it is near, and answers.
        page = new_page(gl, 360, 740, has_touch=True)
        assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('salon3d'))")
        page.evaluate("document.querySelector('.tresd').scrollIntoView({block:'center',behavior:'instant'})")
        page.wait_for_selector(".tresd.lista", timeout=90000)
        # Game: the best plan needs 7 blocks; a bad one runs out of blocks and gets a hint.
        def put(names):
            for name in names.split():
                page.click(f"[data-k={name}]")
        put("curtain curtain curtain curtain carpet carpet carpet carpet")
        expect(page.locator("#j-aviso")).to_contain_text("Se acabaron")
        expect(page.locator("#j-pista")).to_be_visible()
        page.click("#j-otra")
        expect(page.locator("#j-eco")).to_have_text("1.88")
        put("panel panel panel panel tile tile")
        assert float(page.inner_text("#j-eco")) > .6
        page.click("#j-quitar")
        put("tile tile")
        expect(page.locator("#j-eco")).to_have_text("0.60")
        expect(page.locator("#j-aviso")).to_contain_text("con 7 bloques")
        expect(page.locator("[data-k=carpet]")).to_be_disabled()
        page.click("#j-aplauso")
        page.click("[data-giro='1']")
        print("game ok")
        # Sit at a desk: its clarity comes from the engine and improves with the blocks already placed.
        page.click("#sentarse")
        expect(page.locator("#mi-banca")).to_have_text("Fila 4, banca 3: claridad 73 de 100, bien")
        page.click("#oir-banca")
        expect(page.locator("#oir-banca")).to_have_class(re.compile("sonando"))
        page.click("#oir-banca")
        page.click("#j-otra")
        expect(page.locator("#mi-banca")).to_have_text("Fila 4, banca 3: claridad 58 de 100")
        page.click("#sentarse")
        expect(page.locator("#oir-banca")).to_be_hidden()
        print("seat ok")
        page.click("[data-m=explorar]")
        for key, title in (("piso", "Piso"), ("pizarron", "Pizarrón"), ("mesabanco", "Mesabanco"), ("escritorio", "Escritorio"), ("ventana", "Ventana"), ("muro", "Muro"), ("aplauso", "¡Plas!")):
            page.click(f"[data-o={key}]")
            expect(page.locator("#r-titulo")).to_have_text(title)
        expect(page.locator("#r-texto")).to_contain_text("0.60")
        page.click("[data-o=muro]")
        page.click("[data-o=aplauso]")
        expect(page.locator("#r-texto")).to_contain_text("1.88")
        page.click("[data-o=ventana]")
        page.evaluate("document.querySelector('.tresd').scrollIntoView({block:'center',behavior:'instant'})")
        page.wait_for_timeout(500)
        box = page.locator(".tresd canvas").bounding_box()
        page.touchscreen.tap(box["x"] + box["width"] * .5, box["y"] + box["height"] * .62)
        expect(page.locator("#r-titulo")).to_have_text(re.compile("Piso|Mesabanco|Sofi|Beto|Ana|Memo|Lupita"), timeout=8000)
        print("3D touch ok:", page.inner_text("#r-titulo"))

        # Every student speaks, plays a voice and changes with the panels.
        for who in ("profe", "sofi", "beto", "ana", "memo", "lupita"):
            b = page.locator(f"[data-id={who}]")
            b.click()
            expect(b).to_have_class("sonando")
            box = page.locator(".dicho").bounding_box()
            assert box["y"] + box["height"] <= 740 and box["y"] > 0, (who, box)  # the bubble is on screen
        sad = page.inner_text("#d-texto")
        page.click("[data-g=paneles]")
        assert page.inner_text("#d-texto") != sad and page.locator(".sonando").count() == 0
        page.click("[data-v=hoy]")
        expect(page.locator("[data-v=hoy]")).to_have_class(re.compile("sonando"))
        page.keyboard.press("Escape")
        assert page.locator(".sonando").count() == 0
        page.focus("#telon")
        for _ in range(30):
            page.keyboard.press("ArrowLeft")
        assert float(page.evaluate("getComputedStyle(document.querySelector('.telon')).getPropertyValue('--x')").strip("% ")) < 40
        print("voices and comparison ok")

        # Chapter menu: opens, closes with Escape, and takes you there.
        page.click(".indice")
        expect(page.locator("#capitulos a")).to_have_count(12)
        page.keyboard.press("Escape")
        expect(page.locator("#capitulos")).to_be_hidden()
        page.click(".indice")
        page.click("#capitulos a[href='#preguntas']")
        page.wait_for_timeout(2500)
        expect(page.locator(".cap-num")).to_have_text("11/12")
        page.click(".preguntas summary >> nth=0")
        expect(page.locator(".preguntas details p").first).to_be_visible()
        print("chapters ok")

        # Turning the phone rebuilds every scene.
        go(page, ".viaje", .5)
        page.set_viewport_size({"width": 740, "height": 360})
        page.wait_for_timeout(900)
        assert fits(page)
        go(page, ".escena", .37)
        page.set_viewport_size({"width": 1200, "height": 700})
        page.wait_for_timeout(900)
        go(page, ".escena", .95)
        assert shown(page, ".pasos li")[3] > .95 and page.evaluate("document.querySelectorAll('.polvo i').length") == 22
        print("rotation ok")

        # Reduced motion: everything is visible, nothing is pinned.
        page = new_page(gl, 360, 740, reduced_motion="reduce")
        assert "con-anima" not in (page.get_attribute("html", "class") or "")
        assert min(shown(page, ".tramos li, .pasos li, .paradas li, .funciones li, .sobre, .notas span, .gente button, h2")) == 1 and fits(page)
        assert page.inner_text("#ms") == "1.88"
        page.keyboard.press("Tab")
        expect(page.locator(".saltar")).to_be_focused()
        print("reduced motion ok")
        assert not errors, errors

        # Without WebGL the photo stays and the buttons still answer.
        flat = p.chromium.launch(args=["--disable-gpu", "--disable-3d-apis", "--disable-software-rasterizer"])
        page = new_page(flat, 360, 740)
        page.evaluate("document.querySelector('.tresd').scrollIntoView({block:'center',behavior:'instant'})")
        expect(page.locator(".carga")).to_contain_text("no pudo abrir el 3D", timeout=30000)
        page.click("[data-k=panel]")
        assert float(page.inner_text("#j-eco")) < 1.88
        page.click("[data-m=explorar]")
        page.click("[data-o=piso]")
        expect(page.locator("#r-titulo")).to_have_text("Piso")
        print("no WebGL ok")
        with page.expect_navigation():
            page.locator(".cierre .boton").evaluate("e => e.click()")
        expect(page.locator("#headline")).to_be_attached()
    print("ALL OK")


if __name__ == "__main__":
    main()
