/* Run against a locally served Q Bank with node tests/reader.cjs http://127.0.0.1:8078/ */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch();
  try {
    const url=process.argv[2] || 'http://127.0.0.1:8078/';
    const hub='#/hb2/physiology/respiratory';
    for(const width of [360,320,390,768,1280]){
      const p=await browser.newPage({viewport:{width,height:730},reducedMotion:'reduce',serviceWorkers:'block'});
      p.setDefaultTimeout(4000);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      const click=async sel=>{await p.locator(sel).first().click();await p.waitForTimeout(80)};
      const cmd=action=>click('[data-ds="'+action+'"]');
      const here=async selector=>p.locator(selector).first().waitFor({state:'visible'});
      const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width+' '+p.url());
      await p.goto(url+'#/home');
      await click('a[href="#/hb2"]');await click('a[href="#/hb2/physiology"]');
      await click('.ds-promo');await here('.ds-chapter');await fit();
      await click('.ds-chapter .ds-primary');await here('.ds-part');
      assert.equal(await p.locator('.brand,.topbar,.dock').count(),0);
      assert.equal(await p.locator('.ds-part').count(),1);
      await cmd('advance');await cmd('advance');await fit();
      await p.evaluate(()=>scrollTo(0,365));await p.waitForTimeout(280);
      assert(await p.locator('.ds-away').count());
      await p.evaluate(()=>scrollTo(0,176));await p.waitForTimeout(200);
      assert.equal(await p.locator('.ds-away').count(),0);
      const y=await p.evaluate(()=>scrollY);
      await p.reload();await here('.ds-part[data-number="2"]');await p.waitForTimeout(250);
      assert(Math.abs((await p.evaluate(()=>scrollY))-y)<16,'reading position changed');
      await cmd('prefs');await click('[data-value="deep"]');await click('[data-value="22"]');
      await click('[data-value="dark"]');await click('[data-value="continuous"]');await cmd('close');
      assert.equal(await p.locator('.ds-part').count(),9);
      await fit();await p.locator('.breath-model summary').click();await cmdModel();
      async function cmdModel(){await click('.br-next');await click('.br-pneumo');assert(await p.locator('.br-next').isDisabled());await fit()}
      await p.evaluate(()=>scrollTo(0,0));await cmd('prefs');await click('[data-value="sections"]');await click('[data-value="core"]');await cmd('close');
      await cmd('contents');await click('[data-ds="jump"][data-value="4"]');await here('[data-number="4"]');
      await click('.ds-bar a');await here('.ds-home');await click('.ds-chapter .ds-primary');
      await here('[data-number="4"]');await fit();
      await cmd('advance');await cmd('advance');await cmd('advance');
      await here('.ds-secondary');await fit();await click('a[href$="/cards"]');await cmd('flip');await cmd('rate');
      await click('.ds-back');await click('a[href$="/summary"]');assert.equal(await p.locator('.ds-recap li').count(),6);
      await click('.ds-back');await click('a[href$="/check"]');await cmd('reveal');await cmd('next');await cmd('reveal');
      await cmd('answer');await here('.ds-reason');await fit();
      if(width===360){
        await click('.ds-back');await click('a[href$="/bank"]');
        for(const coll of ['past','curated']){
          await click('a[href*="/'+coll+'/setup/resp-mech"]');await here('.setup-head');
          assert.match(await p.locator('.topicchips').innerText(),/Mechanics of Breathing/i);
          await click('[data-a="start"]');await here('.qbar');await click('[data-a="exit"]');
          await p.locator('#keep').uncheck();await click('[data-a="leave"]');await here('.ds-home');await click('a[href$="/bank"]');
        }
      }
      assert.deepEqual(errors,[]);await p.close();console.log('PASS',width);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
