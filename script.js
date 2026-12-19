const loader=document.querySelector('.page-loader');
const prefersReducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let hasSeenLoader=false;
try{hasSeenLoader=sessionStorage.getItem('happys-entry-seen')==='yes';sessionStorage.setItem('happys-entry-seen','yes')}catch(error){hasSeenLoader=false}
if(loader){if(hasSeenLoader||prefersReducedMotion){loader.remove()}else{const minimum=520;const started=performance.now();const release=()=>setTimeout(()=>{loader.classList.add('is-leaving');setTimeout(()=>loader.remove(),420)},Math.max(0,minimum-(performance.now()-started)));if(document.readyState==='complete')release();else window.addEventListener('load',release,{once:true});setTimeout(release,1100)}}

// Keep editorial punctuation conversational without changing substantive copy.
const copyWalker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
const copyNodes=[];while(copyWalker.nextNode())copyNodes.push(copyWalker.currentNode);
copyNodes.forEach(node=>{if(node.nodeValue.includes('—'))node.nodeValue=node.nodeValue.replace(/\s*—\s*/g,', ')});

// One shared public navigation across the static pages.
const currentPage=location.pathname.split('/').filter(Boolean).pop()||'';
const contextualParents={
  'animals-in-need':'/animal-welfare',
  'donate':'/animal-welfare',
  'customers':'/marketplace',
  'shop':'/marketplace',
  'apply':'/marketplace',
  'partner':'/services',
  'foster-network-how-it-works':'/animals-in-need',
  'foster':'/animals-in-need',
  'submit-animal':'/animals-in-need',
  'animal-resources':'/animal-welfare',
  'i-found-a-cat':'/animal-welfare',
  'volunteer-opportunities':'/services',
  'research':'/animal-welfare',
  'global-picture':'/research',
  'houston-specifically':'/research',
  'what-actually-works':'/research',
  'where-happys-fits':'/research',
  'welfare-operating-context':'/animal-welfare',
  'welfare-practical-principle':'/animal-welfare',
  'welfare-partnerships':'/animal-welfare',
  'create-account':'/login',
  'report-concern':'/contact',
  'how-it-works':'/'
};
const contextualParent=contextualParents[currentPage];
const pageMain=document.querySelector('main');
const internalNavigationKey='happys-previous-navigation';
let recordedInternalNavigation=null;
try{recordedInternalNavigation=JSON.parse(sessionStorage.getItem(internalNavigationKey)||'null')}catch(error){recordedInternalNavigation=null}
if(contextualParent&&pageMain){const fallbackHref=contextualParent;const contextNav=document.createElement('nav');contextNav.className='context-back-row';contextNav.setAttribute('aria-label','Contextual navigation');contextNav.innerHTML=`<div class="shell"><a href="${fallbackHref}" data-context-back><span aria-hidden="true">←</span> Back</a></div>`;pageMain.prepend(contextNav);const backLink=contextNav.querySelector('[data-context-back]');let hasUsablePreviousPage=false;try{const currentUrl=new URL(location.href);const storedDestination=recordedInternalNavigation?new URL(recordedInternalNavigation.destination):null;const storedSource=recordedInternalNavigation?new URL(recordedInternalNavigation.source):null;const storedNavigationMatches=storedDestination?.href===currentUrl.href&&storedSource?.origin===currentUrl.origin&&storedSource.href!==currentUrl.href;if(storedNavigationMatches)hasUsablePreviousPage=true;if(document.referrer){const referrer=new URL(document.referrer);const currentHost=location.hostname.toLowerCase();const referrerHost=referrer.hostname.toLowerCase();const sameOrigin=referrer.origin===location.origin;const happysHost=referrerHost==='happysfoundation.org'||referrerHost.endsWith('.happysfoundation.org');const currentIsHappys=currentHost==='happysfoundation.org'||currentHost.endsWith('.happysfoundation.org');if((sameOrigin||(happysHost&&currentIsHappys))&&referrer.href!==location.href)hasUsablePreviousPage=true}}catch(error){hasUsablePreviousPage=false}backLink.addEventListener('click',event=>{if(!hasUsablePreviousPage)return;event.preventDefault();window.history.back()})}
document.addEventListener('click',event=>{const link=event.target.closest('a[href]');if(!link||link.matches('[data-context-back]')||link.target==='_blank'||event.defaultPrevented)return;try{const destination=new URL(link.href,location.href);if(destination.origin!==location.origin||destination.href===location.href)return;sessionStorage.setItem(internalNavigationKey,JSON.stringify({source:location.href,destination:destination.href}))}catch(error){}},{capture:true});
if(currentPage==='services'&&location.hash==='#available')window.addEventListener('load',()=>requestAnimationFrame(()=>document.getElementById('hire')?.scrollIntoView()),{once:true});
const primaryLinks=[['/mission','Our Mission'],['/marketplace','Marketplace'],['/contact','Contact Us'],['/about','About Us']];
const utilityLinks=[['/login','Log In']];
const actionLinks=[['/customers','Hire the Team'],['/donate','Donate']];
const activeGroups={
  '/mission':['about','research','how-it-works','global-picture','houston-specifically','what-actually-works','where-happys-fits'],
  '/animal-welfare':['welfare-operating-context','welfare-practical-principle','welfare-partnerships','animal-resources','animals-in-need','foster-network-how-it-works','submit-animal','foster'],
  '/services':['volunteer-opportunities','partner','customers','apply'],
  '/marketplace':['shop','login','create-account','account']
};
const isActive=href=>currentPage===href.replace(/^\//,'')||(activeGroups[href]||[]).includes(currentPage);
const missionLinks=[['/mission','Our Mission'],['/about','About Us'],['/research','Research'],['/how-it-works',"How Happy's Works"]];
const animalResourceLinks=[['/animal-resources','Houston Animal Resources'],['/animals-in-need','Foster Network'],['/foster','Foster Guidance'],['/foster-network-how-it-works','How the Foster Network Works']];
const getInvolvedLinks=[['/volunteer-opportunities','Volunteer Opportunities'],['/partner','Partner With Us'],['/foster','Become a Foster'],['/customers','Hire the Team'],['/apply','Provider Application']];
const dropdownMarkup=(id,label,href,links,tabClass='',feature=null)=>`<div class="nav-dropdown ${tabClass} ${feature?'feature-dropdown':'compact-dropdown'}"><div class="welfare-tab"><a href="${href}" class="${isActive(href)?'active':''}" data-nav-panel-link="${id}">${label}</a><button type="button" aria-expanded="false" aria-controls="${id}" aria-label="Open ${label} menu" data-nav-menu-toggle="${id}"><span aria-hidden="true">⌄</span></button></div><div class="nav-dropdown-menu" id="${id}" data-nav-menu="${id}"><div class="nav-dropdown-links"><p>${label}</p>${links.map(([itemHref,itemLabel])=>`<a href="${itemHref}">${itemLabel}<span aria-hidden="true">→</span></a>`).join('')}</div>${feature?`<a class="nav-dropdown-feature" href="${feature.href||href}"><img src="${feature.image}" alt="${feature.alt}" loading="lazy" decoding="async"><span><b>${feature.eyebrow}</b><strong>${feature.title}</strong><small>${feature.copy}</small><i>${feature.link} →</i></span></a>`:''}</div></div>`;
const missionMenu=dropdownMarkup('mission-menu','Our Mission','/mission',missionLinks,'primary-dropdown',{image:'assets/images/about-happy.jpeg',alt:"Happy, the stray cat whose story inspired Happy's Foundation.",eyebrow:'Our purpose',title:"Understanding Happy's",copy:"Learn why Happy's was founded, the challenges we're working to address, and how our animal-welfare and paid-work initiatives fit together.",link:'Explore our mission'});
const animalResourcesMenu=dropdownMarkup('animal-resources-menu','Animal Resources','/animal-resources',animalResourceLinks,'primary-dropdown animal-resources-dropdown',{href:'/animal-resources',image:'assets/images/nav-animal-resources-cats.jpeg',alt:'A black cat grooming a smaller tabby kitten outdoors.',eyebrow:'Animal resources',title:'Finding the Right Help',copy:'Explore Houston-area animal-welfare resources, learn about fostering, and understand how existing organizations can support animals in need.',link:'Explore animal resources'});
const getInvolvedMenu=dropdownMarkup('get-involved-menu','Get Involved','/services',getInvolvedLinks,'primary-dropdown',{image:'assets/images/hands-paperwork.jpg',alt:'Adult hands signing a form at a wooden table.',eyebrow:'Take part',title:'Choose the place that fits.',copy:'Volunteer, apply as a provider, become a foster, hire the team, or build alongside Happy’s as a partner.',link:'See all ways to get involved'});
document.querySelectorAll('.header-inner').forEach(header=>{header.innerHTML=`<div class="header-top"><a class="brand" href="/"><img class="brand-logo" src="/assets/images/happys-logo.svg" alt=""><span>Happy's <em>Foundation</em></span></a><div class="header-right-actions"><a class="header-login" href="/login">Log In</a><a class="header-contact" href="/contact">Contact Us</a><a class="header-cta header-donate" href="/donate">Donate</a></div><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" data-menu-toggle><span class="sr-only">Open navigation</span><span></span><span></span></button></div><nav class="desktop-nav" aria-label="Primary navigation">${missionMenu}<a href="/i-found-a-cat"${currentPage==='i-found-a-cat'?' class="active"':''}>I Found an Animal</a>${animalResourcesMenu}<a href="/marketplace"${isActive('/marketplace')?' class="active"':''}>Marketplace</a>${getInvolvedMenu}</nav>`});
const mobilePrimary=[...primaryLinks,...utilityLinks,['/customers','Hire the Team'],['/donate','Donate']];
const mobileGroup=(label,href,links)=>{const id=`mobile-${label.toLowerCase().replace(/\s+/g,'-')}`;return `<div class="mobile-welfare-group"><div class="mobile-group-heading"><a href="${href}">${label}</a><button type="button" aria-expanded="false" aria-controls="${id}" aria-label="Expand ${label}" data-mobile-submenu-toggle="${id}"><span aria-hidden="true">⌄</span></button></div><div class="mobile-submenu" id="${id}" data-mobile-submenu="${id}" hidden>${links.map(([itemHref,itemLabel])=>`<a class="mobile-subnav" href="${itemHref}">${itemLabel}</a>`).join('')}</div></div>`};
document.querySelectorAll('.mobile-nav-inner').forEach(nav=>{nav.innerHTML=`${mobileGroup('Our Mission','/mission',missionLinks)}<a href="/i-found-a-cat">I Found an Animal</a>${mobileGroup('Animal Resources','/animal-resources',animalResourceLinks)}<a href="/marketplace">Marketplace</a>${mobileGroup('Get Involved','/services',getInvolvedLinks)}<a href="/login">Log In</a><a href="/contact">Contact Us</a><a href="/donate">Donate</a>`});
document.querySelectorAll('.header-donate').forEach(link=>{link.href='/donate';link.classList.toggle('active',currentPage==='donate')});
document.querySelectorAll('.brand em').forEach(label=>{label.textContent='Foundation'});
const footerMarkup='<div><h3>Help animals</h3><a href="/animals-in-need">Animals in need</a><a href="/submit-animal">Find animal assistance</a><a href="/foster">Foster network</a><a href="/animal-resources">Houston resources</a></div><div><h3>Take part</h3><a href="/customers">Hire the team</a><a href="/shop">Shop Happy\'s</a><a href="/volunteer-opportunities">Volunteer opportunities</a><a href="/apply">Apply to the Team</a><a href="/partner">Partner with us</a></div><div><h3>Account & safety</h3><a href="/login">Log in</a><a href="/report-concern">Safety &amp; reporting</a><a href="/contact">Contact us</a><a href="/privacy">Privacy</a><a href="/photo-credits">Photo credits</a></div>';
document.querySelectorAll('.footer-links').forEach(footer=>{footer.innerHTML=footerMarkup});
document.querySelectorAll('.footer-intro').forEach(intro=>{let tagline=intro.querySelector('p');if(!tagline){tagline=document.createElement('p');intro.append(tagline)}tagline.innerHTML='They can’t ask.<br>We don’t wait.'});
const socialMarkup='<span aria-label="Instagram link coming soon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle class="social-dot" cx="17.4" cy="6.7" r="1"></circle></svg></span><span aria-label="TikTok link coming soon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4v10.1a4.5 4.5 0 1 1-3.2-4.3"></path><path d="M14.5 4c.6 2.5 2.1 3.9 4.4 4.2"></path></svg></span><span aria-label="Facebook link coming soon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.8 20v-7h2.5l.4-3h-2.9V8.1c0-.9.3-1.5 1.5-1.5h1.6V4a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4V10H8.1v3h2.6v7"></path></svg></span>';
document.querySelectorAll('.footer-bottom').forEach(bottom=>{let socials=bottom.querySelector('.social-links');if(!socials){socials=document.createElement('div');socials.className='social-links';bottom.append(socials)}socials.innerHTML=socialMarkup});
// Remove unfinished visual scaffolding from the public site until real imagery exists.
document.querySelectorAll('.visual-placeholder,.system-tile,.about-story-character,.team-story-media,.foster-editorial-frame,.foster-human-frame,.foster-story-frame,.foster-listing-photo').forEach(element=>element.remove());
document.querySelectorAll('section').forEach(section=>{if(!section.textContent.trim()&&!section.querySelector('form,input,button,img,picture,video'))section.remove()});
/* Preview forms intentionally retain their page-specific disclosure and labels.
   Do not make an unconnected form look operational. */
document.querySelectorAll('.field-privacy-note').forEach(note=>{if(/future uploads|exif|filenames/i.test(note.textContent))note.remove()});

const menuButton=document.querySelector('[data-menu-toggle]');
const mobileMenu=document.querySelector('[data-mobile-menu]');
function setMenu(open){if(!menuButton||!mobileMenu)return;menuButton.setAttribute('aria-expanded',String(open));mobileMenu.hidden=!open;document.body.classList.toggle('menu-open',open);const label=menuButton.querySelector('.sr-only');if(label)label.textContent=open?'Close navigation':'Open navigation'}
menuButton?.addEventListener('click',()=>setMenu(menuButton.getAttribute('aria-expanded')!=='true'));
mobileMenu?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setMenu(false)));
window.addEventListener('resize',()=>{if(innerWidth>900)setMenu(false)});
const navMenuButtons=[...document.querySelectorAll('[data-nav-menu-toggle]')];
const navLabel=(button)=>button.closest('.nav-dropdown')?.querySelector('[data-nav-panel-link]')?.textContent.trim()||'navigation';
const closeNavMenus=(exceptId='')=>navMenuButtons.forEach(button=>{const id=button.dataset.navMenuToggle;const menu=document.querySelector(`[data-nav-menu="${id}"]`);if(id===exceptId)return;button.setAttribute('aria-expanded','false');button.setAttribute('aria-label',`Open ${navLabel(button)} menu`);menu?.classList.remove('is-open')});
const setNavPanel=(id,open,moveFocus=false)=>{const button=document.querySelector(`[data-nav-menu-toggle="${id}"]`);const menu=document.querySelector(`[data-nav-menu="${id}"]`);closeNavMenus(open?id:'');button?.setAttribute('aria-expanded',String(open));if(button)button.setAttribute('aria-label',`${open?'Close':'Open'} ${navLabel(button)} menu`);menu?.classList.toggle('is-open',open);if(open&&moveFocus)menu?.querySelector('.nav-dropdown-links a')?.focus()};
navMenuButtons.forEach(button=>{button.addEventListener('click',()=>{const id=button.dataset.navMenuToggle;setNavPanel(id,button.getAttribute('aria-expanded')!=='true')});button.addEventListener('keydown',event=>{if(event.key!=='ArrowDown')return;event.preventDefault();setNavPanel(button.dataset.navMenuToggle,true,true)})});
const desktopHoverNavigation=matchMedia('(min-width:701px) and (hover:hover) and (pointer:fine)');
document.querySelectorAll('.desktop-nav .nav-dropdown').forEach(dropdown=>{const button=dropdown.querySelector('[data-nav-menu-toggle]');if(!button)return;let closeTimer;dropdown.addEventListener('pointerenter',()=>{if(!desktopHoverNavigation.matches)return;clearTimeout(closeTimer);setNavPanel(button.dataset.navMenuToggle,true)});dropdown.addEventListener('pointerleave',()=>{if(!desktopHoverNavigation.matches)return;clearTimeout(closeTimer);closeTimer=setTimeout(()=>{if(!dropdown.matches(':focus-within'))setNavPanel(button.dataset.navMenuToggle,false)},90)});dropdown.addEventListener('focusout',event=>{if(event.relatedTarget&&dropdown.contains(event.relatedTarget))return;requestAnimationFrame(()=>{if(!dropdown.contains(document.activeElement)&&!dropdown.matches(':hover'))setNavPanel(button.dataset.navMenuToggle,false)})})});
document.querySelectorAll('[data-mobile-submenu-toggle]').forEach(button=>button.addEventListener('click',()=>{const submenu=document.querySelector(`[data-mobile-submenu="${button.dataset.mobileSubmenuToggle}"]`);const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',`${open?'Collapse':'Expand'} ${button.closest('.mobile-welfare-group')?.querySelector('a')?.textContent||'menu'}`);if(submenu)submenu.hidden=!open}));
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const openButton=navMenuButtons.find(button=>button.getAttribute('aria-expanded')==='true');
  const restoreMobileFocus=menuButton?.getAttribute('aria-expanded')==='true'&&mobileMenu?.contains(document.activeElement);
  setMenu(false);
  closeNavMenus();
  if(restoreMobileFocus)menuButton.focus();
  else openButton?.focus();
});
document.addEventListener('click',event=>{if(!event.target.closest('.nav-dropdown'))closeNavMenus()});
document.querySelectorAll('[data-year]').forEach(el=>el.textContent=new Date().getFullYear());

const donationAmounts = document.querySelector('[data-donation-amounts]');
const donationAction = document.getElementById('donation-action');
if (donationAmounts && donationAction) {
  const updateDonationAction = () => {
    const selection = donationAmounts.querySelector('input:checked');
    donationAction.href = selection.value;
    donationAction.textContent = selection.dataset.donationLabel;
  };
  donationAmounts.addEventListener('change', updateDonationAction);
  window.addEventListener('pageshow', updateDonationAction);
  updateDonationAction();
  donationAmounts.hidden = false;
}

const form=document.querySelector('[data-newsletter-form]');
const status=document.querySelector('[data-form-status]');
form?.addEventListener('submit',event=>{event.preventDefault();const email=form.elements.email;if(!email.checkValidity()){status.textContent='Please enter a valid email address.';status.style.color='#7c5940';email.focus();return}status.textContent='Newsletter signup is coming soon.';status.style.color='#596052';form.reset()});
// Frontend-only preview forms. Connect to an approved form handler before launch.
document.querySelectorAll('[data-preview-form]').forEach(previewForm=>previewForm.addEventListener('submit',event=>{event.preventDefault();const previewStatus=previewForm.querySelector('[data-preview-status]');const requiredCheckboxGroup=previewForm.querySelector('[data-required-checkbox-group]');if(requiredCheckboxGroup&&!requiredCheckboxGroup.querySelector('input[type="checkbox"]:checked')){if(previewStatus)previewStatus.textContent='Please select at least one role.';requiredCheckboxGroup.querySelector('input[type="checkbox"]')?.focus();return}if(!previewForm.checkValidity()){previewForm.reportValidity();if(previewStatus)previewStatus.textContent='Please complete the required fields.';return}const adultOnly=previewForm.querySelector('[data-adult-only]');if(adultOnly&&adultOnly.value!=='yes'){if(previewStatus)previewStatus.textContent=adultOnly.dataset.adultMessage||'Paid tutors and independent service providers must be at least 18 years old. Youth volunteering for ages 14 to 17 is still in development and is not an active program.';adultOnly.focus();return}previewForm.classList.add('was-submitted');const disclosure=previewForm.querySelector('.form-disclosure');if(previewStatus)previewStatus.textContent=disclosure?.textContent?.trim()||'Preview only. Nothing was submitted.';}));

document.querySelectorAll('.footer-bottom').forEach(bottom=>{if(!bottom.querySelector('a[href="mailto:info@happysfoundation.org"]')){const email=document.createElement('a');email.href='mailto:info@happysfoundation.org';email.textContent='info@happysfoundation.org';const socials=bottom.querySelector('.social-links');bottom.insertBefore(email,socials||null)}});

const safetyReportForm=document.querySelector('[data-form-name="private safety report"]');
if(safetyReportForm&&!safetyReportForm.querySelector('.form-safety-note')){const note=document.createElement('p');note.className='form-safety-note';note.textContent='Do not include Social Security numbers, financial information, medical records, exact home addresses, or unnecessary identifying details about another person. Do not confront a suspected offender.';safetyReportForm.querySelector('.form-disclosure')?.after(note)}

document.querySelectorAll('[data-jurisdiction-guide]').forEach(guide=>{const controls=[...guide.querySelectorAll('input[name="found-jurisdiction"]')];const panels=[...guide.querySelectorAll('[data-jurisdiction-panel]')];const update=()=>{const selected=controls.find(control=>control.checked)?.value||'houston';panels.forEach(panel=>{panel.hidden=panel.dataset.jurisdictionPanel!==selected})};controls.forEach(control=>control.addEventListener('change',update));update()})
const speciesGuidance=[...document.querySelectorAll('[data-species-guidance]')];const speciesChoices=[...document.querySelectorAll('[data-species-target]')];const speciesSlot=document.querySelector('[data-species-slot]');if(speciesGuidance.length&&speciesChoices.length&&speciesSlot){speciesSlot.append(...speciesGuidance);const closeSpecies=()=>{speciesSlot.hidden=true;delete speciesSlot.dataset.active;speciesGuidance.forEach(section=>{section.hidden=true});speciesChoices.forEach(choice=>{choice.setAttribute('aria-expanded','false');choice.removeAttribute('aria-current');const arrow=choice.querySelector('i');if(arrow)arrow.textContent='→'})};const selectSpecies=species=>{if(speciesSlot.dataset.active===species&&!speciesSlot.hidden){closeSpecies();return}const selected=speciesGuidance.find(section=>section.dataset.speciesGuidance===species);if(!selected)return;speciesSlot.hidden=false;speciesSlot.dataset.active=species;speciesGuidance.forEach(section=>{section.hidden=section!==selected});speciesChoices.forEach(choice=>{const active=choice.dataset.speciesTarget===species;choice.setAttribute('aria-expanded',String(active));if(active)choice.setAttribute('aria-current','true');else choice.removeAttribute('aria-current');const arrow=choice.querySelector('i');if(arrow)arrow.textContent=active?'↓':'→'})};speciesChoices.forEach(choice=>choice.addEventListener('click',()=>selectSpecies(choice.dataset.speciesTarget)));closeSpecies()}
const contactForm=document.querySelector('[data-form-name="contact inquiry"]');
if(contactForm){const contactParams=new URLSearchParams(location.search);const requestedReason=contactParams.get('reason');const requestedMessage=contactParams.get('message');const reasonField=contactForm.elements.reason;const messageField=contactForm.elements.message;if(requestedReason&&[...reasonField.options].some(option=>option.value===requestedReason))reasonField.value=requestedReason;if(requestedMessage&&!messageField.value)messageField.value=requestedMessage}
document.querySelectorAll('[data-foster-carousel]').forEach(carousel=>{const viewport=carousel.querySelector('[data-carousel-viewport]');const track=carousel.querySelector('[data-carousel-track]');const cards=[...track.children];const previous=carousel.querySelector('[data-carousel-previous]');const next=carousel.querySelector('[data-carousel-next]');const carouselStatus=carousel.querySelector('[data-carousel-status]');let index=0;const visibleCount=()=>matchMedia('(max-width:620px)').matches?1:2;const update=()=>{const visible=visibleCount();const maximum=Math.max(0,cards.length-visible);index=Math.min(index,maximum);const cardWidth=cards[0]?.getBoundingClientRect().width||0;const gap=parseFloat(getComputedStyle(track).gap)||0;track.style.transform=`translateX(-${index*(cardWidth+gap)}px)`;previous.disabled=index===0;next.disabled=index===maximum;if(carouselStatus)carouselStatus.textContent=`Showing sample ${index+1} through ${Math.min(index+visible,cards.length)} of ${cards.length}`};previous.addEventListener('click',()=>{index=Math.max(0,index-1);update()});next.addEventListener('click',()=>{index=Math.min(cards.length-visibleCount(),index+1);update()});viewport.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();previous.click()}if(event.key==='ArrowRight'){event.preventDefault();next.click()}});window.addEventListener('resize',update);update()});
document.querySelectorAll('[data-needs-explorer]').forEach(explorer=>{const items=[...explorer.querySelectorAll('article')];const activate=item=>{items.forEach(candidate=>{const active=candidate===item;candidate.classList.toggle('is-active',active);candidate.querySelector('button').setAttribute('aria-expanded',String(active));candidate.querySelector('p').hidden=!active})};items.forEach(item=>{const button=item.querySelector('button');button.addEventListener('click',()=>activate(item));item.addEventListener('pointerenter',()=>{if(matchMedia('(min-width:901px)').matches)activate(item)})})});
document.querySelectorAll('[data-foster-journey]').forEach(journey=>{const items=[...journey.querySelectorAll('li')];const detail=journey.querySelector('.foster-journey-detail');const detailLabel=detail.querySelector(':scope>span');const detailCopy=detail.querySelector(':scope>p');const branches=journey.querySelector('[data-journey-branches]');const previous=journey.querySelector('[data-journey-previous]');const next=journey.querySelector('[data-journey-next]');let index=0;const activate=nextIndex=>{index=Math.max(0,Math.min(items.length-1,nextIndex));items.forEach((item,itemIndex)=>{const active=itemIndex===index;item.classList.toggle('is-active',active);const button=item.querySelector('button');if(active)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current')});const activeItem=items[index];detailLabel.textContent=`${activeItem.querySelector('span').textContent} · ${activeItem.querySelector('b').textContent}`;detailCopy.textContent=activeItem.querySelector('p').textContent;branches.hidden=index!==2;previous.disabled=index===0;next.disabled=index===items.length-1};items.forEach((item,itemIndex)=>item.querySelector('button').addEventListener('click',()=>activate(itemIndex)));previous.addEventListener('click',()=>activate(index-1));next.addEventListener('click',()=>activate(index+1));activate(0)});
// Frontend-only safety screening. A future server endpoint must keep urgent/abuse reports private and route them for human review.
const safetyScreen=document.querySelector('[data-animal-safety-screen]');
const urgentGuidance=document.querySelector('[data-urgent-guidance]');
function updateSafetyGuidance(){if(!safetyScreen||!urgentGuidance)return;const flagged=[...safetyScreen.querySelectorAll('[data-urgent-field]')].some(field=>field.value==='yes')||safetyScreen.querySelector('[name="currently-safe"]')?.value==='no';urgentGuidance.hidden=!flagged}
safetyScreen?.addEventListener('change',updateSafetyGuidance);updateSafetyGuidance();
const resourceEntries=[...document.querySelectorAll('[data-resource-entry]')];
if(resourceEntries.length){const search=document.querySelector('[data-resource-search]');const filters=[...document.querySelectorAll('[data-resource-filter]')];const status=document.querySelector('[data-resource-status]');const empty=document.querySelector('[data-resource-empty]');const allowed=new Set(filters.map(button=>button.dataset.resourceFilter));const requested=new URLSearchParams(location.search).get('service');let active=allowed.has(requested)?requested:'all';const updateResources=()=>{const query=(search?.value||'').trim().toLowerCase();let visible=0;resourceEntries.forEach(entry=>{const services=(entry.dataset.services||'').split(/\s+/);const haystack=`${entry.dataset.search||''} ${entry.textContent}`.toLowerCase();const show=(active==='all'||services.includes(active))&&(!query||haystack.includes(query));entry.hidden=!show;if(show)visible++});filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.resourceFilter===active)));if(status)status.textContent=`Showing ${visible} of ${resourceEntries.length} reviewed resources.`;if(empty)empty.hidden=visible!==0};filters.forEach(button=>button.addEventListener('click',()=>{active=button.dataset.resourceFilter;updateResources()}));search?.addEventListener('input',updateResources);updateResources()}
const opportunityEntries=[...document.querySelectorAll('[data-opportunity-entry]')];
if(opportunityEntries.length){const filters=[...document.querySelectorAll('[data-opportunity-filter]')];const status=document.querySelector('[data-opportunity-status]');let active='all';const updateOpportunities=()=>{let visible=0;opportunityEntries.forEach(entry=>{const show=active==='all'||entry.dataset.kind===active;entry.hidden=!show;if(show)visible++});filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.opportunityFilter===active)));if(status)status.textContent=`Showing ${visible} reviewed recurring or ongoing opportunities.`};filters.forEach(button=>button.addEventListener('click',()=>{active=button.dataset.opportunityFilter;updateOpportunities()}));updateOpportunities()}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const homepageHeroFeature=document.querySelector('.homepage-checker .home-hero-feature');
const homepageCanvas=document.querySelector('#main-content.homepage-checker');
function alignHomepageHeroToCheckerboard(){
  if(!homepageHeroFeature||!homepageCanvas)return;
  homepageHeroFeature.style.removeProperty('--home-hero-grid-nudge');
  if(innerWidth>700)return;
  const cell=parseFloat(getComputedStyle(homepageCanvas).getPropertyValue('--home-checker-cell'));
  if(!cell)return;
  const canvasTop=homepageCanvas.getBoundingClientRect().top;
  const imageTop=homepageHeroFeature.getBoundingClientRect().top;
  const alignedTop=Math.round((imageTop-canvasTop)/cell)*cell;
  homepageHeroFeature.style.setProperty('--home-hero-grid-nudge',`${alignedTop-(imageTop-canvasTop)}px`);
}
document.fonts?.ready.then(alignHomepageHeroToCheckerboard);
window.addEventListener('load',alignHomepageHeroToCheckerboard,{once:true});
window.addEventListener('resize',alignHomepageHeroToCheckerboard);
document.querySelectorAll('[data-service-select]').forEach(serviceLink=>serviceLink.addEventListener('click',event=>{const requestSection=document.querySelector('#request');const serviceSelect=requestSection?.querySelector('select[name="service"]');if(!requestSection||!serviceSelect)return;event.preventDefault();const serviceName=serviceLink.dataset.serviceSelect;if([...serviceSelect.options].some(option=>option.value===serviceName)){serviceSelect.value=serviceName;serviceSelect.dispatchEvent(new Event('change',{bubbles:true}))}requestSection.scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});serviceSelect.focus({preventScroll:true});history.replaceState(null,'','#request')}));
const reveals=document.querySelectorAll('.reveal');
if(reduced||!('IntersectionObserver'in window)){reveals.forEach(el=>el.classList.add('is-visible'))}else{const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}}),{threshold:.12});reveals.forEach(el=>observer.observe(el))}

// Homepage-only progressive motion: content remains visible unless this enhancement initializes.
const homepageMotion=document.querySelector('#main-content.homepage-checker');
if(homepageMotion&&!reduced&&'IntersectionObserver'in window){
  homepageMotion.classList.add('homepage-motion','homepage-motion-preparing');
  void homepageMotion.offsetWidth;
  requestAnimationFrame(()=>homepageMotion.classList.remove('homepage-motion-preparing'));
  const hero=homepageMotion.querySelector('[data-home-hero]');
  const homeRevealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');homeRevealObserver.unobserve(entry.target)}}),{threshold:.08,rootMargin:'0px 0px -14% 0px'});
  let motionStarted=false;
  const startHomepageMotion=()=>{if(motionStarted)return;motionStarted=true;homepageMotion.querySelectorAll('[data-home-reveal]').forEach(section=>homeRevealObserver.observe(section));requestAnimationFrame(()=>requestAnimationFrame(()=>hero?.classList.add('is-visible')))};
  if(loader?.isConnected){const loaderObserver=new MutationObserver(()=>{if(!loader.isConnected){loaderObserver.disconnect();startHomepageMotion()}});loaderObserver.observe(document.body,{childList:true});setTimeout(startHomepageMotion,1600)}else startHomepageMotion();
}

// Mission-only progressive reveal; content is visible by default and with reduced motion.
const missionMotion=document.querySelector('#main-content.mission-redesign');
if(missionMotion&&!reduced&&'IntersectionObserver'in window){
  missionMotion.classList.add('mission-motion');
  const missionObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');missionObserver.unobserve(entry.target)}}),{threshold:.08,rootMargin:'0px 0px -12% 0px'});
  missionMotion.querySelectorAll('[data-mission-hero],[data-mission-reveal]').forEach(section=>missionObserver.observe(section));
}

// How-it-works-only progressive reveal; content remains visible without JS and with reduced motion.
const howMotion=document.querySelector('#main-content.how-redesign');
if(howMotion&&!reduced&&'IntersectionObserver'in window){
  howMotion.classList.add('how-motion');
  const howObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');howObserver.unobserve(entry.target)}}),{threshold:.08,rootMargin:'0px 0px -12% 0px'});
  howMotion.querySelectorAll('[data-how-hero],[data-how-reveal]').forEach(section=>howObserver.observe(section));
}
