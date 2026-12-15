// A page load plays the ident once. Returning from a match only shows the lobby.
(()=>{
 const intro=document.getElementById('studioIntro'),lobby=document.getElementById('lobby');
 function finish(){
 clearTimeout(fallback);
 window.removeEventListener('keydown',skip);
 intro.remove();
 lobby.inert=false
 }
 function skip(e){
 if(['Escape','Enter','Space'].includes(e.code)){
 e.preventDefault();finish()
 }
 }
 const fallback=setTimeout(finish,3000);
 window.addEventListener('keydown',skip);
 intro.addEventListener('click',finish);
 intro.addEventListener('animationend',e=>{if(e.animationName==='studioFade')finish()})
})();