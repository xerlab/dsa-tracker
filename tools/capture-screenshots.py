import asyncio, sys, os
from playwright.async_api import async_playwright
OUT=sys.argv[1]
URL='http://localhost:4173/explore.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(ignore_default_args=['--hide-scrollbars'])
        for theme in ['light','dark']:
            d=f'{OUT}/{theme}'; os.makedirs(d,exist_ok=True)
            errs=[]
            async def newpage():
                pg=await b.new_page(viewport={'width':1280,'height':1700},device_scale_factor=1.5)
                pg.on('pageerror',lambda e: errs.append(str(e)))
                await pg.goto(f'{URL}?theme={theme}'); await pg.wait_for_timeout(900)
                return pg
            pg=await newpage()
            L=lambda s: pg.locator('#live '+s)
            tray=L('[class*="trayCol"]').first
            async def shot(name, wait=250, el=None):
                await pg.wait_for_timeout(wait)
                await (el or tray).screenshot(path=f'{d}/{name}.png')
            async def park(): await pg.mouse.move(2,2)
            # ---------- Tray & Actions Card ----------
            await park(); await shot('01-tray-expanded-default')
            await L('button[aria-label="Collapse history"]').click(); await park()
            await shot('02-tray-collapsed-ready-watch-first', 500)
            await L('button[aria-label^="Mark “"]').first.hover(); await shot('03-watch-first-circle-hover', 400)
            for _ in range(3):
                await L('button[aria-label^="Mark “"]').first.click(); await pg.wait_for_timeout(500)
            await park(); await shot('04-ready-countdown-target')
            await L('button[aria-label^="Start problem"]').click(); await shot('05-starting-opening-judge', 300)
            await pg.wait_for_timeout(1800); await park(); await shot('06-solving')
            await L('button[role="radio"][aria-label^="Thinking"]').click(); await park(); await shot('07-solving-phase-thinking')
            await L('button[role="radio"][aria-label^="Coding"]').hover(); await shot('08-phase-circle-hover-tooltip', 500)
            for _ in range(4): await L('button:has-text("10 min")').click()
            await park(); await shot('09-overtime-past-target')
            await L('button:has-text("Simulate WA")').click(); await park(); await shot('10-unaccepted-verdict-still-solving')
            await L('button[aria-label^="Pause timer"]').click(); await park(); await shot('11-paused')
            await L('button[aria-label^="Watch video solution"]').click(); await park(); await shot('12-video-opened-counted-as-help')
            await L('button[aria-label="Problem actions"]').click(); await shot('13-problem-actions-menu')
            await pg.keyboard.press('Escape'); await park()
            await L('button[aria-label="Mark accepted"]').click(); await shot('14-accepted-flash-undo', 150)
            await pg.wait_for_timeout(900); await park(); await shot('15-next-problem-ready-after-accept')
            await L('button[aria-label^="Start problem"]').click(); await pg.wait_for_timeout(1900)
            await L('button[aria-label^="Next problem"]').click(); await park(); await shot('16-deferred-on-leave-undo')
            await L('button[aria-label^="Start problem"]').click(); await pg.wait_for_timeout(600)
            await L('button[aria-label^="Reset timer"]').hover(); await shot('17-reset-timer-hover', 400)
            await L('button[aria-label^="Reset timer"]').click(); await park(); await shot('18-timer-reset-flash-undo')
            await L('button[aria-label^="Countdown"]').click(); await park(); await shot('19-stopwatch-mode-ready', 450)
            await L('button[aria-label^="Stopwatch"]').click()
            await L('button[role="switch"][aria-label="Blind"]').click(); await park(); await shot('20-blind-mode-topics-hidden')
            await L('button[role="switch"][aria-label="Blind"]').click()
            await L('[class*="ringTipWrap"]').hover(); await shot('21-session-ring-tooltip', 400)
            await pg.close()
            # ---------- Problems block ----------
            pg=await newpage(); L=lambda s: pg.locator('#live '+s); tray=L('[class*="trayCol"]').first
            await park()
            await shot('30-problems-levels-default')
            await L('button[role="radio"]:text-is("B")').first.hover(); await shot('31-problems-level-tab-hover-stats')
            await park(); await L('button[class*="topic"]:has-text("Graph")').first.click()
            await L('button[class*="cell"]').nth(3).hover(); await shot('32-problems-topic-in-level-box-hover')
            await park(); await L('[class*="infoBtn"]').click(); await shot('33-problems-colour-info-popup')
            await L('[class*="infoRow"]:has-text("Deferred")').click(); await pg.mouse.click(2,2); await shot('34-problems-status-filter-active')
            await L('[class*="filterTag"]').click()
            await L('[class*="challengeBtn"]').hover(); await shot('35-problems-challenge-button-hover')
            await park(); await L('button[aria-label="By topic"]').click(); await shot('36-problems-practicing-by-topic')
            await L('[class*="levelPick"] button:text-is("C1")').hover(); await shot('37-problems-by-topic-level-hover')
            await L('[class*="levelPick"] button:text-is("C1")').click(); await park(); await shot('38-problems-by-topic-level-selected')
            # ---------- Learning ----------
            await L('button[aria-label="Learning"]').click(); await park(); await shot('45-learning-topic-subtopic-path', 350)
            await L('[class*="pathMore"] button').click(); await park(); await shot('46-learning-all-subtopics-expanded')
            await L('button[class*="topic"]:has-text("DP")').first.click(); await park(); await shot('47-learning-other-topic')
            await L('[class*="pathRow"]').first.hover(); await shot('48-learning-subtopic-hover', 400)
            await L('button[aria-label="Practicing"]').click(); await park()
            # ---------- History (year only) ----------
            await park(); await shot('40-history-year-current')
            await L('button[aria-label^="Wed 2 Dec"]').hover(); await shot('41-history-day-hover')
            await L('button[role="radio"]:text-is("Time")').click(); await park(); await shot('42-history-colour-by-time')
            await L('button[role="radio"]:text-is("Solved")').click()
            await L('button[aria-label="Earlier"]').click(); await park(); await shot('43-history-earlier-half')
            await pg.close()
            # ---------- Settings ----------
            pg=await newpage(); L=lambda s: pg.locator('#live '+s); tray=L('[class*="trayCol"]').first
            await L('button[aria-label="Settings"]').click(); await park(); await shot('50-settings-daily-habit', 400)
            await L('button[aria-label^="Start time"]').click(); await shot('51-settings-time-picker-open', 400)
            await pg.keyboard.press('Escape')
            await L('button[role="radio"]:text-is("Session")').click(); await park(); await shot('52-settings-session')
            await L('button[role="switch"][aria-label="Adjust the length by difficulty"]').click(); await park(); await shot('53-settings-session-adjust-by-difficulty')
            await L('button[role="switch"][aria-label="Adjust the length by difficulty"]').click()
            await L('button[role="radio"]:text-is("Challenges")').click(); await park(); await shot('54-settings-challenge-detail')
            await L('[class*="listItem"]').nth(1).click(); await park(); await shot('55-settings-challenge-detail-level')
            await L('[class*="listItem"]:has-text("New challenge")').click(); await park(); await shot('56-settings-new-challenge')
            await L('button[aria-label="Topic"]').click(); await shot('57-settings-select-dropdown-open', 300)
            await pg.keyboard.press('Escape'); await pg.mouse.click(2,2)
            await L('button[role="radio"]:text-is("Appearance")').click(); await park(); await shot('58-settings-appearance')
            await pg.close()
            # ---------- Challenge entry from Problems ----------
            pg=await newpage(); L=lambda s: pg.locator('#live '+s); tray=L('[class*="trayCol"]').first
            await L('button[class*="topic"]:has-text("DP")').first.click(); await L('[class*="challengeBtn"]').click(); await park()
            await shot('59-settings-new-challenge-prefilled-from-problems', 400)
            await pg.close()
            # ---------- Whole prototype page ----------
            pg=await newpage()
            await pg.screenshot(path=f'{d}/90-prototype-page-full.png', full_page=True)
            await pg.close()
            print(theme, 'errors:', errs)
        await b.close()
asyncio.run(main())
