/* Client review rows (Dec 2026). Two rows moving opposite ways, same build as the client quote pages (Vincent's /quote).
   Every quote is cut word for word from that client's public Trustpilot review (cut only, never rewritten; a leading
   or trailing … marks a cut inside a sentence). Name and star rating exactly as Trustpilot shows them.
   Each card carries Trustpilot's official logo file, unaltered (assets/trustpilot-logo-black.svg, from their brand CDN).
   Source list: reviews/picks.json. Rendered by JS into an empty mount so React never fights the cloned cards. */
(function(){
var R=[{"n": "Tyler Caro", "r": 5, "q": "Their ad quality is very good and has been getting consistent ceramic coating leads which has helped us hire out and generate an extra $35,000 in monthly revenue…"}, {"n": "Carusos Auto Boutique", "r": 5, "q": "I don’t only get more leads on a daily basis (15+) but I also get more qualified leads."}, {"n": "Prestige Detailing", "r": 5, "q": "Their team has a masterful grip on Meta advertising, and the results speak for themselves—we are consistently averaging $30,000 to $40,000 in monthly revenue."}, {"n": "Josh Hampton", "r": 5, "q": "We went from almost no coating and paint correction jobs to being fully booked out in our own shop with nothing but paint correction and ceramic coatings!"}, {"n": "Jack TerHaar", "r": 5, "q": "Since working with Leadfuse, I’ve transitioned my business into a shop and scaled to $45K/month with a fully delegated team."}, {"n": "Pete T", "r": 5, "q": "What used to be a side hustle bringing in a couple thousand dollars a month has now turned into $1,000 days. That didn’t happen by accident."}, {"n": "Mike Reynoso", "r": 5, "q": "…the first month instantly blowing us up with over 95 leads, (5x more than we were used to), I instantly had to hire an admin assistant to help work these leads…"}, {"n": "Austin Elworth", "r": 5, "q": "After we filmed the first campaign and launched the first marketing push, Leads were flying in. Not just 1 or 2. We had 12 leads within the first day!"}, {"n": "Alex", "r": 5, "q": "Since working with LEADFUSE, we’re now averaging 20 to 25 solid leads a week. And these aren’t just people browsing. They’re actually ready to book."}, {"n": "Paxton Kuehn", "r": 5, "q": "Since working with them, I’ve grown to more than fifteen thousand dollars per month, and I can confidently say that I’m on track to scale far beyond that."}, {"n": "VanGo | Convenient Car Care", "r": 5, "q": "Their Meta ad system helped us scale to $25k/month while actually doing less physical work by focusing on higher-ticket offers instead of chasing small jobs."}, {"n": "Jared Santana", "r": 5, "q": "We are seeing returns in the 8 to 10 times ROAS range, but more importantly, the results feel repeatable, predictable, and controlled."}, {"n": "Mohamed Hamed", "r": 5, "q": "But once it worked, IT WORKED! Leads were coming in consistently and my calendar was booked it. I had to hire another employee to handle all the new work."}, {"n": "Grayson", "r": 5, "q": "The marketing which we set in place was fully tailored to me and my business. Day one the leads already began flooding in and being nurtured."}, {"n": "dawson keenan", "r": 5, "q": "They handle everything from running high-performing ads to editing videos and adjusting tasks to keep campaigns optimized."}, {"n": "Christian Douglas", "r": 5, "q": "Sebastian and his team go deep into the details, the copy, the visuals, the psychology behind captions, hooks, and even audio choices."}];
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function card(x){var st='';for(var i=0;i<5;i++)st+=i<x.r?'\u2605':'\u2606';
 return '<figure class="lf-rc"><div><div class="lf-rs" aria-label="'+x.r+' out of 5 stars">'+st+'</div><blockquote>\u201C'+esc(x.q)+'\u201D</blockquote></div><figcaption><span class="n">'+esc(x.n)+'</span><img class="tp" src="/assets/trustpilot-logo-black.svg" alt="Trustpilot" width="82" height="20"></figcaption></figure>'}
function html(){var a='',b='';R.forEach(function(x,i){if(i%2)b+=card(x);else a+=card(x)});
 return '<div class="lf-rv" data-dir="left"><div class="lf-rt">'+a+'</div></div><div class="lf-rv" data-dir="right"><div class="lf-rt">'+b+'</div></div>'}
function slide(el){
 var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 var tr=el.querySelector('.lf-rt'),base=[].slice.call(tr.children);if(!base.length)return;
 var dir=el.getAttribute('data-dir')=='right'?-1:1,speed=dir*(parseFloat(el.getAttribute('data-speed'))||28);
 function clone(n){var c=n.cloneNode(true);c.setAttribute('aria-hidden','true');return c}
 var g=0;while(tr.scrollWidth<el.clientWidth+40&&g++<8)base.forEach(function(n){tr.appendChild(clone(n))});
 var set=[].slice.call(tr.children);set.forEach(function(n){tr.appendChild(clone(n))});
 var first=tr.children[set.length];
 function loopW(){return first.offsetLeft-tr.children[0].offsetLeft}
 var W=loopW(),pos=0,mine=-9,hold=0,down=false,inView=true;
 function now(){return performance.now()}
 function wait(ms){hold=Math.max(hold,now()+ms)}
 if(dir<0){el.scrollLeft=W;pos=el.scrollLeft;mine=pos}
 el.addEventListener('pointerdown',function(e){down=true;wait(1500);if(e.pointerType=='mouse'&&e.button===0)drag(e)},{passive:true});
 el.addEventListener('touchstart',function(){down=true;wait(1500)},{passive:true});
 ['pointerup','pointercancel','touchend','touchcancel'].forEach(function(t){el.addEventListener(t,function(){down=false;wait(1500)},{passive:true})});
 el.addEventListener('wheel',function(){wait(1500)},{passive:true});
 el.addEventListener('scroll',function(){if(Math.abs(el.scrollLeft-mine)>1.5)wait(1500)},{passive:true});
 function drag(e){var x0=e.clientX,s0=el.scrollLeft;el.classList.add('drag');
  function mv(ev){el.scrollLeft=s0-(ev.clientX-x0);wait(1500)}
  function up(){el.classList.remove('drag');down=false;wait(1500);window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up)}
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)}
 if('IntersectionObserver' in window)new IntersectionObserver(function(en){inView=en[0].isIntersecting},{rootMargin:'100px 0px'}).observe(el);
 if(rm)return;
 var last=now();
 function tick(t){var dt=Math.min(64,t-last);last=t;
  var busy=down||t<hold||!inView||document.hidden;
  if(busy){pos=el.scrollLeft}else{
   if(Math.abs(el.scrollLeft-pos)>2)pos=el.scrollLeft;
   W=loopW()||W;pos+=speed*dt/1000;if(pos>=W)pos-=W;if(pos<=0)pos+=W;
   el.scrollLeft=pos;mine=el.scrollLeft}
  requestAnimationFrame(tick)}
 requestAnimationFrame(tick)}
function even(m){var c=m.querySelectorAll('.lf-rc'),h=0,i;
 for(i=0;i<c.length;i++)c[i].style.height='';
 for(i=0;i<c.length;i++)h=Math.max(h,c[i].offsetHeight);
 for(i=0;i<c.length;i++)c[i].style.height=h+'px'}
function mount(){[].forEach.call(document.querySelectorAll('.lf-reviews-mount'),function(m){
 if(m.__lf&&m.querySelector('.lf-rv'))return;m.__lf=1;m.innerHTML=html();
 even(m);[].forEach.call(m.querySelectorAll('.lf-rv'),slide);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){even(m)});
 var w=innerWidth;addEventListener('resize',function(){if(innerWidth!==w){w=innerWidth;even(m)}})})}
var n=0,t=setInterval(function(){mount();if(++n>40)clearInterval(t)},250);
document.addEventListener('DOMContentLoaded',mount);
})();
