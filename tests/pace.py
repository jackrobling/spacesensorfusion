"""Measure UI frame opportunities and the worker clock at 300×, offline."""
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(offline=True, viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((Path(__file__).resolve().parents[1] / "Picture-Compiler.html").as_uri())
    page.wait_for_selector("#range")
    print("Headless Chromium", browser.version)
    for action in ("files", "preset-Belt", "newWatch", "speed-300", "play"):
        page.locator(f"button[data-a={action}]").first.click()
    for view in ("flight", "plant", "plot"):
        page.locator(f"nav button[data-a={view}]").click()
        page.wait_for_timeout(350)
        data = page.evaluate("""() => new Promise(resolve => {
          const timer = () => document.querySelector('#timer').textContent
            .split(':').reduce((s,n)=>60*s+Number(n),0)
          const start=performance.now(), t0=timer(), wall=[]
          const frame=now=>{
            wall.push(now)
            if(now-start<5000)requestAnimationFrame(frame)
            else resolve({wall,sim:timer()-t0,ms:now-start})
          }
          requestAnimationFrame(frame)
        })""")
        wall = data["wall"]
        intervals = sorted(b-a for a,b in zip(wall, wall[1:]))
        print(f"{view:<8} {data['sim']*1000/data['ms']:.1f}×"
              f"   rAF {1000*(len(wall)-1)/(wall[-1]-wall[0]):.1f}/s"
              f"   median {median(intervals):.1f} ms   p95 {intervals[int(.95*len(intervals))]:.1f} ms")
    browser.close()
    assert not errors, errors
