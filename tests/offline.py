"""Run after npm run build with Python Playwright and the chosen browser installed."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--full", action="store_true", help="Run an unattended watch at 300x")
parser.add_argument("--software", action="store_true", help="Disable WebGL and test the CPU fallback")
parser.add_argument("--firefox", action="store_true", help="Run in Firefox instead of Chromium")
parser.add_argument("--capture", type=Path)
options = parser.parse_args()
url = (Path(__file__).resolve().parents[1] / "Picture-Compiler.html").as_uri()

with sync_playwright() as pw:
    if options.firefox:
        browser = pw.firefox.launch(firefox_user_prefs={"webgl.disabled": options.software})
    else:
        browser = pw.chromium.launch(args=["--disable-webgl"] if options.software else ["--enable-unsafe-swiftshader"])
    page = browser.new_page(offline=True, viewport={"width": 1366, "height": 768})
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: external.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    page.goto(url)
    page.wait_for_selector("#range")
    page.set_default_timeout(10000)

    def press(action):
        root = page.locator("dialog") if page.locator("dialog").is_visible() else page
        root.locator(f'button[data-a="{action}"]:visible').first.click()

    assert page.locator("#count").inner_text() == "10"
    assert page.locator("#status").inner_text() == "PAUSED"
    assert "UNKNOWN" in page.locator("#trackName").inner_text()
    if options.capture:
        page.wait_for_timeout(750)
        page.screenshot(path=options.capture, timeout=45000)
    assert page.locator("#list .row").count() == 10
    assert page.locator("#list .weights b").count() == 40
    assert page.locator(".channel svg").count() == 7
    assert page.locator("#latest div").count() == 3
    assert page.locator("#history .observation").count() == 1
    assert "00:00:00" in page.locator("#history").inner_text()
    assert page.locator("#meter-heatGJ polyline").get_attribute("points").count(" ") == 0
    # The volume must orbit in both axes. Compare the actual plotted marks on return.
    def drawn_marks():
        return page.evaluate("""async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          return document.querySelector('#viewport canvas:last-child').toDataURL()
        }""")

    page.evaluate("() => document.fonts.ready")
    assert page.locator('#projection .on').inner_text().lower() == '3d'
    view = page.locator("#viewReadout")
    box = page.locator("#viewport").bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    opening = drawn_marks()
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+95, y+60, steps=5)
    page.mouse.up()
    press("in")
    pose = view.inner_text()
    assert "AZ 322°" in pose and "EL 52°" in pose and "1.20×" in pose, pose
    rotated = drawn_marks()
    assert rotated != opening
    if options.capture:
        page.screenshot(path=options.capture.with_name("orbit.png"), timeout=45000)
    press("2d")
    assert "SLANT RANGE" in view.inner_text() and "1.00×" in view.inner_text()
    press("out")
    assert "0.83×" in view.inner_text()
    press("3d")
    assert view.inner_text() == pose
    assert drawn_marks() == rotated
    press("reset")
    assert drawn_marks() == opening
    # The register's filter and sort order also govern the keys and arrows.
    press("view-Unknown")
    assert page.locator("#list .row").count() == 5
    press("next")
    assert "T-106" in page.locator("#trackName").inner_text()
    press("prev")
    assert "T-104" in page.locator("#trackName").inner_text()
    press("view-All")
    press("sort-range")
    press("pick-112")
    page.keyboard.press("ArrowRight")
    assert "T-109" in page.locator("#trackName").inner_text()
    press("pick-105")
    press("id-3")
    press("release")
    page.wait_for_selector('button.vote[data-a=id-0][aria-pressed=true]')
    press("menu")
    press("settings")
    press("stress")
    press("back")
    assert "WATCH SETTINGS" in page.locator(".dialogHead").inner_text().upper()
    press("back")
    assert "WATCH CONTROLS" in page.locator(".dialogHead").inner_text().upper()
    assert page.locator('dialog [data-a=back]').count() == 0
    press("close")
    press("posture-EMCON")
    page.wait_for_function('document.getElementById("posture").value === "EMCON"')
    press("settings")
    assert page.locator('[data-setting=standing]').is_disabled()
    press("close")
    press("posture-Combat")
    page.wait_for_function('document.getElementById("posture").value === "Combat"')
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
    assert page.locator('dialog [data-a="commit-screen-106"]').count() == 1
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
    # Make frequent reordering exercise the register and the worker's pause path.
    press("sort-range")
    page.evaluate("() => { window.originalRow = document.getElementById('row104') }")
    press("speed-300")
    press("play")
    page.wait_for_function('document.getElementById("timer").textContent >= "00:05:30"')
    press("play")
    page.wait_for_function('document.getElementById("status").textContent === "PAUSED"')
    assert page.evaluate("() => !!window.originalRow && window.originalRow === document.getElementById('row104')")
    assert page.locator("#list .row").count() == 220
    expected = page.locator("#list .row").evaluate_all(
        """rows => rows[(rows.findIndex(row => row.classList.contains('selected'))+1)%rows.length].id"""
    )
    press("next")
    assert page.locator("#list .selected").get_attribute('id') == expected
    press("menu")
    press("finish")
    press("finishNow")
    page.wait_for_selector(".records")
    assert page.locator(".records tbody tr").count() == 220
    press("again")
    page.wait_for_function('document.getElementById("count").textContent === "10"')
    # Exercise the new workspaces, then compare a portable save and the end of its replay.
    press("files")
    press("preset-Refit")
    press("newWatch")
    page.wait_for_selector("dialog",state="hidden")
    press("flight")
    assert "Dione" in page.locator("#ports").inner_text()
    assert page.locator("#orbitMap").evaluate("""n =>
        Math.abs(n.width/n.clientWidth-n.height/n.clientHeight) < 0.01
        && n.getContext("2d").getImageData(0,0,n.width,n.height).data.some(v => v)
    """)
    press("dock-0")
    page.wait_for_selector("[data-a=transfer]")
    press("transfer")
    press("speed-300")
    press("play")
    page.wait_for_function('document.getElementById("timer").textContent >= "00:02:10"')
    press("play")
    page.wait_for_function('document.getElementById("status").textContent === "PAUSED"')
    assert "received" in page.locator("#berth").inner_text()
    press("plant")
    assert page.locator("#mesh .cells i").count() == 96
    assert page.locator("#module3").get_by_text("Off").count() == 1
    press("repair-3")
    page.select_option("#radiator","75")
    page.select_option("#coolant","50")
    press("flight")
    press("releasePort")
    page.fill("#target0", "45")
    page.fill("#target1", "-15")
    page.locator("#helm button").click()
    page.wait_for_function('document.getElementById("attitude").textContent.includes("-15")')
    press("play")
    page.wait_for_function('document.getElementById("timer").textContent >= "00:07:00"')
    press("play")
    page.wait_for_function('document.getElementById("status").textContent === "PAUSED"')
    final_state = page.locator("#stateVector").inner_text()
    at = page.locator("#timer").inner_text()
    press("plant")
    assert page.locator("#module3").get_by_text("On").count() == 1
    assert page.locator("#radiator").input_value() == "75"
    press("files")
    with page.expect_download() as saved:
        press("save")
    data = Path(saved.value.path()).read_bytes()
    recording = json.loads(data)
    assert recording["config"]["propellant"] == 287
    assert recording["orders"][-1]["command"]["target"] == [45,-15,0]
    def load_file(action, payload):
        with page.expect_file_chooser() as chooser:
            press(action)
        chooser.value.set_files({"name":"test.json","mimeType":"application/json","buffer":payload})
    load_file("import", b'{"format":"broken"}')
    page.wait_for_function('document.getElementById("fileStatus").textContent.includes("Invalid")')
    assert page.locator("#timer").inner_text() == at
    load_file("playback",data)
    page.wait_for_function('document.getElementById("status").textContent.startsWith("REPLAY")')
    press("speed-300")
    press("play")
    page.wait_for_function('document.getElementById("status").textContent === "REPLAY END"')
    press("flight")
    assert page.locator("#stateVector").inner_text() == final_state
    press("files")
    page.fill("#seekAt","50")
    press("seek")
    page.wait_for_function('document.getElementById("timer").textContent === "00:00:50"')
    press("files")
    press("take")
    page.wait_for_function('document.getElementById("status").textContent === "PAUSED"')
    press("files")
    load_file("import",data)
    page.wait_for_selector("dialog",state="hidden")
    press("flight")
    assert page.locator("#stateVector").inner_text() == final_state
    press("files")
    press("preset-Standard")
    press("newWatch")
    page.wait_for_selector("dialog",state="hidden")
    for width,height in [(1440,900),(1280,720),(1024,768),(390,844),(360,740)]:
        page.set_viewport_size({"width":width, "height":height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for desk in ["flight","plant"]:
            press(desk)
            assert page.locator("header").evaluate("n => n.scrollWidth <= innerWidth")
            assert page.locator("#desk").evaluate("n => n.scrollWidth <= n.clientWidth")
            page.locator("#desk [data-a=plot]").click()
        if width < 960:
            press("trackPanel")
            assert page.locator("#left").evaluate("n => n.scrollWidth <= n.clientWidth")
            press("pick-104")
            assert page.locator("#right").evaluate("n => n.scrollWidth <= n.clientWidth")
            assert page.locator("#right").is_visible()
            press("task-pulse")
            page.wait_for_selector('button[data-a=stop-pulse]')
            assert "All" in page.locator('button[data-a=stop-pulse]').inner_text()
            # A transient notice must paint above the drawer even on a phone.
            assert page.locator("#toast").evaluate("""el => {
                el.style.pointerEvents = "auto"
                const r = el.getBoundingClientRect()
                const front = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
                el.style.removeProperty("pointer-events")
                return el === front
            }""")
            press("stop-pulse")
            press("closePanels")
    # Reset any simulated time and changes from the control checks.
    press("menu")
    press("restart")
    press("again")
    page.wait_for_selector("dialog",state="hidden")
    page.wait_for_function('document.getElementById("timer").textContent === "00:00:00"')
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
        page.wait_for_selector("dialog",state="hidden")
        page.wait_for_selector("#range")
    assert not errors, errors
    assert not external, external
    browser.close()
    print("Offline local-file controls, responsive layout and restart passed.")
