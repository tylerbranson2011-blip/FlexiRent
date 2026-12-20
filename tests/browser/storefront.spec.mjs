import { test, expect } from '@playwright/test';
test('preview loads and gear search is usable',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#browse')).toBeVisible();
 await expect(page.locator('#liveSearch')).toBeVisible();
 await page.locator('#liveSearch').fill('trailer');
 await expect(page.locator('#liveSearch')).toHaveValue('trailer');
 await expect(page.locator('#liveCategory')).toBeVisible();
});
test('dashboard-only tools are not exposed on homepage',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#adminPanel')).toBeHidden();
 await expect(page.locator('#dashboardAdminAction')).toBeHidden();
 await expect(page.locator('#platformFeedbackForm')).toBeHidden();
});
test('website feedback opens in dialog and requires sign in to submit',async({page})=>{
 await page.goto('/');
 await page.locator('#openPlatformFeedback').click();
 await expect(page.locator('#accountPopup')).toBeVisible();
 await expect(page.locator('#platformFeedbackForm')).toBeVisible();
 await page.locator('#platformFeedbackForm textarea[name="review"]').fill('Please add a more detailed location filter.');
 await page.locator('#platformFeedbackForm button[type="submit"]').click();
 await expect(page.locator('#platformFeedbackStatus')).toContainText('Please sign in');
});

test('published listing shows photos and complete details',async({page})=>{
 await page.route('**/rest/v1/listings?**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{id:'11111111-1111-4111-8111-111111111111',owner_id:'22222222-2222-4222-8222-222222222222',title:'16-foot utility trailer',description:'Full trailer description and pickup instructions',category:'trailer',city:'Hazard',state:'KY',zip_code:'41701',price_per_day:45,image_url:'https://photos.test/cover.jpg',status:'published'}])}));
 await page.route('**/rest/v1/listing_photos?**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{listing_id:'11111111-1111-4111-8111-111111111111',image_url:'https://photos.test/cover.jpg',position:0},{listing_id:'11111111-1111-4111-8111-111111111111',image_url:'https://photos.test/side.jpg',position:1}])}));
 await page.goto('/');
 await expect(page.locator('.live-listing')).toHaveCount(1);
 await expect(page.locator('.live-listing img')).toHaveAttribute('src','https://photos.test/cover.jpg');
 await page.getByRole('button',{name:'View all photos & details'}).click();
 await expect(page.locator('#listingDetails')).toBeVisible();
 await expect(page.locator('#listingDetailsInfo')).toContainText('Full trailer description and pickup instructions');
 await expect(page.locator('#listingDetailsInfo')).toContainText('41701');
 await expect(page.locator('#listingDetailsPhotos .owner-detail-thumb')).toHaveCount(2);
 await page.getByRole('button',{name:'Show listing photo 2'}).click();
 await expect(page.locator('#listingDetailsPhotos .owner-detail-hero')).toHaveAttribute('src','https://photos.test/side.jpg');
});


test('dashboard opens as popup and stays off homepage after closing',async({page})=>{
 await page.addInitScript(()=>{
   sessionStorage.setItem('kavoltri_preview_session',JSON.stringify({
     access_token:'test-session-for-ui-only',
     expires_at:Math.floor(Date.now()/1000)+3600
   }));
 });
 await page.goto('/');
 await expect(page.locator('#headerDashboard')).toBeVisible();
 await expect(page.locator('#dashboard')).toBeHidden();
 await page.locator('#headerDashboard').click();
 await expect(page.locator('#accountPopup')).toBeVisible();
 await expect(page.locator('#accountPopup #dashboard')).toBeVisible();
 await expect(page.locator('#dashboardProfileAction')).toBeVisible();
 await page.locator('#popupClose').click();
 await expect(page.locator('#accountPopup')).toBeHidden();
 await expect(page.locator('main #dashboard')).toBeHidden();
 await page.locator('#headerDashboard').click();
 await expect(page.locator('#accountPopup #dashboard')).toBeVisible();
 await page.locator('#popupClose').click();
 await expect(page.locator('main #dashboard')).toBeHidden();
});

test('mobile category filters, owner onboarding and zero horizontal overflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route('**/rest/v1/listings?**',route=>route.fulfill({json:[{id:'11111111-1111-4111-8111-111111111111',owner_id:'22222222-2222-4222-8222-222222222222',title:'Utility trailer',description:'Heavy duty trailer',category:'trailer',city:'Hazard',state:'KY',zip_code:'41701',price_per_day:45,status:'published'}]}));
 await page.route('**/rest/v1/listing_photos?**',route=>route.fulfill({json:[]}));
 await page.goto('/');
 await expect(page.locator('.live-listing')).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.locator('[data-cat="rv"]').click();
 await expect(page.locator('#listingEmpty')).toBeVisible();
 await page.locator('#emptyReset').click();
 await expect(page.locator('.live-listing')).toHaveCount(1);
 await page.locator('#heroOwner').click();
 await expect(page.locator('#account-signup')).toBeVisible();
 await expect(page.locator('input[name="role"][value="owner"]')).toBeChecked();
});

test('private report uses authenticated backend and is not exposed after closing',async({page})=>{
 const uid='33333333-3333-4333-8333-333333333333';
 await page.addInitScript(()=>sessionStorage.setItem('kavoltri_preview_session',JSON.stringify({access_token:'mock',expires_at:Date.now()/1000+3600})));
 await page.route('**/auth/v1/user',route=>route.fulfill({json:{id:uid,email:'tester@example.test'}}));
 await page.route('**/rest/v1/**',route=>{
  const url=route.request().url();
  if(url.includes('account_roles?'))return route.fulfill({json:[{account_type:'renter'}]});
  if(url.includes('rpc/kavoltri_is_admin'))return route.fulfill({json:false});
  if(url.includes('kavoltri_reports')&&route.request().method()==='POST'){
   expect(route.request().postDataJSON()).toEqual({reason:'unsafe',details:'Fictional safety concern for browser testing'});
   return route.fulfill({status:201,body:''});
  }
  return route.fulfill({json:[]});
 });
 await page.goto('/');
 await page.locator('#headerDashboard').click();
 await expect(page.locator('#dashboardRole')).toHaveText('Renter account');
 await expect(page.locator('#dashboardContactAction')).toBeHidden();
 await page.locator('#dashboardReportAction').click();
 await page.locator('#reportReason').selectOption('unsafe');
 await page.locator('#reportDetails').fill('Fictional safety concern for browser testing');
 await page.locator('#reportAcknowledged').check();
 await page.locator('#reportDemo button[type="submit"]').click();
 await expect(page.locator('#reportResult')).toContainText('Report sent privately');
 await page.locator('#popupClose').click();
 await expect(page.locator('#report-demo')).toBeHidden();
});
