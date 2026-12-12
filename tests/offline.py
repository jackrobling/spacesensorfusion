"""Run after npm run build with Python Playwright and its Chromium installed."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--full", action="store_true", help="Run an unattended watch at 300x")
parser.add_argument("--software", action="store_true", help="Disable WebGL and test the CPU fallback")
parser.add_argument("--capture", type=Path)
options = parser.parse_args()
url = (Path(__file__).resolve().parents[1] / "Picture-Compiler.html").as_uri()

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--disable-webgl"] if options.software else ["--enable-unsafe-swiftshader"])
    page = browser.new_page(offline=True, viewport={"width": 1366, "height": 768})
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: external.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    page.goto(url)
    page.wait_for_selector("#range")
    page.set_default_timeout(10000)

    def press(action):
        page.locator(f'button[data-a="{action}"]:visible').first.click()

    assert page.locator("#count").inner_text() == "10"
    assert page.locator("#status").inner_text() == "PAUSED"
    assert "UNKNOWN" in page.locator("#trackName").inner_text()
    if options.capture:
        page.wait_for_timeout(750)
        page.screenshot(path=options.capture)
    assert page.locator("#list .row").count() == 10
    assert page.locator("#list .weights b").count() == 40
    assert page.locator(".channel svg").count() == 7
    assert page.locator("#latest div").count() == 3
    assert page.locator("#history .observation").count() == 1
    assert "00:00:00" in page.locator("#history").inner_text()
    assert page.locator("#meter-heatGJ polyline").get_attribute("points").count(" ") == 0
    press("view-Unknown")
    assert page.locator("#list .row").count() == 5
    press("view-All")
    press("sort-due")
    press("sort-due")
    assert page.locator("#list .row").first.get_attribute("data-a") == "pick-113"
    press("sort-id")
    # Choose T-108 on the bearing/elevation view, then check both linked views.
    profile = page.locator("#elevation")
    box = profile.bounding_box()
    profile.click(position={"x": 39 + 82/360*(box["width"]-58), "y": 8 + (45-9)/90*(box["height"]-30)})
    assert "T-108" in page.locator("#trackName").inner_text()
    assert page.locator("#list .selected").get_attribute("data-a") == "pick-108"
    assert page.locator("#history .observation").count() == 0
    press("brief")
    assert "Operation Janus" in page.locator("dialog").inner_text()
    press("close")
    press("pick-106")
    press("id-2")
    press("task-deep")
    press("speed-120")
    press("play")
    page.wait_for_function('document.getElementById("glyph").textContent.includes("Veil · 1")')
    press("play")
    page.wait_for_function('document.getElementById("status").textContent === "PAUSED"')
    assert "00:02:30" in page.locator("#history").inner_text()
    assert page.locator("#meter-heatGJ polyline").get_attribute("points").count(" ") >= 5
    press("defence")
    press("cover-screen")
    press("close")
    press("sensors")
    press("2d")
    press("layers")
    press("layer-shells")
    press("layers")
    press("ship")
    page.select_option("#posture", "Cruise")
    page.wait_for_function('document.getElementById("shipdata").textContent.includes("100%")')
    page.wait_for_selector("#viewport canvas.model")
    press("plot")
    press("3d")
    press("posture-Combat")
    page.wait_for_function('document.getElementById("posture").value === "Combat"')
    press("settings")
    press("stress")
    press("exercise")
    page.wait_for_function('document.getElementById("count").textContent === "220"')
    press("menu")
    press("finish")
    press("finishNow")
    page.wait_for_selector(".records")
    assert page.locator(".records tbody tr").count() == 220
    press("again")
    page.wait_for_function('document.getElementById("count").textContent === "10"')
    for width,height in [(1440,900),(1280,720),(1024,768),(390,844),(360,740)]:
        page.set_viewport_size({"width":width, "height":height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width < 960:
            press("trackPanel")
            assert page.locator("#left").evaluate("n => n.scrollWidth <= n.clientWidth")
            press("pick-104")
            assert page.locator("#right").evaluate("n => n.scrollWidth <= n.clientWidth")
            assert page.locator("#right").is_visible()
            press("closePanels")
    if options.full:
        page.set_viewport_size({"width":1280, "height":720})
        press("speed-300")
        press("play")
        page.wait_for_selector(".result", timeout=65000)
        print(page.locator(".stats").inner_text())
        assert page.locator(".records tbody tr").count() == 52
        assert "74%" in page.locator(".stats").inner_text()
        if options.capture:
            page.screenshot(path=options.capture.with_name("debrief.png"))
        press("again")
        page.wait_for_selector("#range")
    assert not errors, errors
    assert not external, external
    browser.close()
    print("Offline local-file controls, responsive layout and restart passed.")
