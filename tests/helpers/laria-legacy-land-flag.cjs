'use strict';

// The retired Land og flagg entry is no longer a public sign. Historical
// sessions and their assessment/persistence contracts remain supported.
// Exercise the original topic + Start handlers without adding a hidden sign
// or shipping a test-only route to children.
module.exports=async function openLegacyLandFlag(page){
  await page.evaluate(()=>{
    const screen=document.querySelector('#geography-screen.active');
    const topic=screen?.querySelector('[data-geo-theme="country"]');
    const start=screen?.querySelector('#start-geography-theme');
    if(!topic||!start)throw Error('Missing the original Land og flagg controls');
    topic.click();
    start.click();
  });
};
