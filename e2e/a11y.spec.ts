import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {auditControlNames,formatControlNameFailures} from './control-names';
test('real interactive states pass axe WCAG A/AA and keyboard access at two widths',async({page})=>{
  for(const width of [1280,390]){
    await page.setViewportSize({width,height:850});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('./');
    await expect(page.locator('#workbench h2').first()).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.scripture-footer')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations).toEqual([]);
    // axe's `label` rule accepts a bare `placeholder` as an accessible name, so a
    // deleted label can leave this gate green. See `control-names.ts`.
    expect(formatControlNameFailures(await auditControlNames(page)),`form controls named only by placeholder/title at ${width}px`).toEqual([]);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(()=>document.activeElement?.tagName==='A'||document.activeElement?.tagName==='BUTTON')).toBe(true);
  }
});

test('real completed lesson state passes the accessibility gate at mobile width',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('./');
 await page.locator('input[name="bit"][value="1"]').check();await page.locator('#encode').click();await expect(page.locator('#verified')).toContainText('BOTH VERIFIERS');await expect(page.locator('#decoded')).toContainText('1 — read from r');await expect(page.locator('#negative-claim')).toBeVisible();await page.locator('#deterministic').click();await expect(page.locator('#verdict')).toContainText('DETERMINISTIC OUTPUT');await page.locator('#message').fill('Changed fictional document');await expect(page.locator('#verified')).toContainText('Not verified');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 const findings=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
 expect(findings.violations).toEqual([]);
 // axe's `label` rule accepts a bare `placeholder` as an accessible name, so a
 // deleted label can leave this gate green. See `control-names.ts`.
 expect(formatControlNameFailures(await auditControlNames(page)),'form controls named only by placeholder/title in the completed lesson state').toEqual([]);
});

test('Challenge result and error states pass the production accessibility gate',async({page})=>{
 test.setTimeout(300_000);
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:850});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('./#challenge');
  const worked=page.locator('#student-worked');if((await worked.getAttribute('open'))===null)await worked.locator('summary').click();await page.locator('#student-load-worked').click();await page.locator('#student-trials').fill('10');await page.locator('#student-run').click();await expect(page.locator('#student-state')).toHaveAttribute('data-state','complete',{timeout:180_000});
  for(const state of ['complete','error']){
   if(state==='error'){await page.locator('#student-code').fill('def adversary(oracle) -> int:\n    return 2\n');await page.locator('#student-run').click();await expect(page.locator('#student-state')).toHaveAttribute('data-state','error',{timeout:180_000});}
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   const findings=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(findings.violations,`axe ${state} at ${width}px`).toEqual([]);
   expect(formatControlNameFailures(await auditControlNames(page)),`control names ${state} at ${width}px`).toEqual([]);
  }
 }
});
