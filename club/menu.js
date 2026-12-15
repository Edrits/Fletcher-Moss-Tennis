(()=>{
const $=q=>document.querySelector(q);
const menu=$('.fm .menu'),nav=$('#nav');
function openMenu(show){if(nav.classList.contains('open')===show)return;nav.classList.toggle('open',show);menu.setAttribute('aria-expanded',show);menu.setAttribute('aria-label',show?'Close menu':'Open menu');
 document.body.classList.toggle('menu-open',show);
 if(show)nav.querySelector('a').focus({preventScroll:true})}
const narrow=matchMedia('(max-width:1080px)');
narrow.addEventListener('change',()=>openMenu(false));
document.querySelector('header').addEventListener('focusout',e=>{
 if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))openMenu(false)
});
menu.onclick=()=>openMenu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))openMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){openMenu(false);menu.focus()}});
})();
