'use strict';

// Fragment serials for the gallery. The guide uses the White Wolf model
// from api.changes.tg/model/HeartLocket/White%20Wolf.json (Gift Changes).
// Static WebP posters stay in place until the first frame is ready.
(()=>{
  if(!window.IntersectionObserver || !window.customElements)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const visible=new Set(), active=new Set();
  const guideDialog=document.querySelector('#guide');
  const android=/Android/i.test(navigator.userAgent) || window.Telegram?.WebApp?.platform==='android';
  let library, frame, scrollTimer, scrolling=false;
  if(android){
    document.documentElement.classList.add('android');
    // Keep the last painted frame during a fling. Reconcile visible tiles once at rest.
    document.addEventListener('scroll',()=>{
      if(!scrolling){
        scrolling=true;
        for(const tile of active)tile.player?.pause();
      }
      clearTimeout(scrollTimer);
      scrollTimer=setTimeout(()=>{
        scrolling=false;
        schedule();
      },140);
    },{capture:true,passive:true});
  }
  function getPlayer(){
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='motion/lottie_light_canvas.min.js';
      script.onload=()=>resolve(window.lottie);
      script.onerror=reject;
      document.head.append(script);
    });
    return library;
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(sync);
  }
  function sync(){
    frame=0;
    if(scrolling && !intro.open && !suspended && !document.hidden && !reduced.matches)return;
    const surface=guideDialog.open?guideDialog:sheet.open?sheet:app;
    const playing=[];
    if(!reduced.matches && !suspended && !document.hidden && !intro.open){
      for(const tile of visible){
        if(!surface.contains(tile) || tile.closest('.slides [aria-current=false]'))continue;
        playing.push(tile);
      }
      // Prioritize fully visible cards, and limit concurrent canvas work in a WebView.
      playing.sort((a,b)=>b.ratio-a.ratio);
      playing.splice(android?1:3);
    }
    for(const tile of active)if(!playing.includes(tile))tile.stop();
    playing.forEach((tile,index)=>{if(!active.has(tile))tile.start(index); else if(android && tile.resume)tile.resume()});
  }
  const visibility=new IntersectionObserver(entries=>{
    for(const {target,intersectionRatio} of entries){
      target.ratio=intersectionRatio;
      if(target.isConnected && intersectionRatio>=.45)visible.add(target);
      else visible.delete(target);
    }
    schedule();
  },{threshold:[0,.45,.75,.98]});
  class GiftMotion extends HTMLElement {
    connectedCallback(){visibility.observe(this)}
    disconnectedCallback(){
      visibility.unobserve(this);
      visible.delete(this);
      this.stop();
      schedule();
    }
    stop(){
      active.delete(this);
      this.resume=null;
      clearTimeout(this.timer);
      this.request?.abort();
      this.request=null;
      this.player?.destroy();
      this.player=null;
      this.classList.remove('ready');
    }
    async start(index){
      active.add(this);
      const request=this.request=new AbortController();
      try{
        const [lottie,data]=await Promise.all([
          getPlayer(),
          fetch('motion/'+this.dataset.key+'.json',{signal:request.signal}).then(response=>{
            if(!response.ok)throw new Error('Gift animation unavailable');
            return response.json();
          })
        ]);
        if(request.signal.aborted)return;
        const player=this.player=lottie.loadAnimation({
          container:this,renderer:'canvas',autoplay:false,loop:false,animationData:data,
          rendererSettings:{dpr:Math.min(devicePixelRatio,android?1.5:2),preserveAspectRatio:'xMidYMid meet'}
        });
        player.setSubframe(false);
        const play=()=>{
          if(request.signal.aborted)return;
          if(!android)return player.goToAndPlay(0,true);
          this.resume=()=>player.play();
          player.goToAndStop(0,true);
          if(!scrolling)player.play();
        };
        player.addEventListener('DOMLoaded',()=>{
          if(request.signal.aborted)return;
          this.classList.add('ready');
          this.timer=setTimeout(play,index*230);
        });
        player.addEventListener('complete',()=>{
          this.resume=null;
          if(this.hasAttribute('data-once')){
            this.remove();
            return;
          }
          if(!request.signal.aborted)this.timer=setTimeout(play,950+index*180);
        });
      }catch{
        // Fail back to the original static token without blocking navigation.
        if(!request.signal.aborted)this.remove();
      }
    }
  }
  const changes=new MutationObserver(schedule);
  for(const dialog of [guideDialog,intro,sheet])changes.observe(dialog,{attributes:true,attributeFilter:['open','aria-current'],subtree:dialog===guideDialog});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){for(const tile of active)tile.stop()}
    else schedule();
  });
  document.addEventListener('editions-suspend',()=>{for(const tile of active)tile.stop()});
  document.addEventListener('editions-resume',schedule);
  reduced.addEventListener('change',schedule);
  window.addEventListener('resize',()=>{for(const tile of active)tile.player?.resize()});
  customElements.define('gift-motion',GiftMotion);
})();
