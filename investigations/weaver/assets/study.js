(() => {
"use strict";
const path=[[139.867,375.816],[146.335,383.242],[154.618,391.927],[164.446,401.806],[175.618,412.81],[187.932,424.822],[201.17,437.724],[215.182,451.382],[229.865,465.679],[246.48,480.362],[263.297,494.76],[279.929,508.754],[296.258,522.178],[312.218,534.895],[327.725,546.79],[342.71,557.777],[357.108,567.739],[370.901,576.643],[384.038,584.388],[396.487,590.94],[408.247,596.266],[419.285,600.331],[429.55,603.137],[439.058,604.632],[447.761,604.85],[455.623,603.775],[462.696,601.238],[468.811,597.391],[473.851,592.418],[477.782,586.37],[480.538,579.264],[482.083,571.15],[482.369,562.094],[481.327,552.132],[478.908,541.346],[475.01,529.805],[469.601,517.591],[462.595,504.773],[453.456,491.635],[441.881,478.43],[428.155,465.209],[411.792,452.239],[393.631,439.673],[373.925,427.627],[352.908,416.22],[330.866,405.502],[308.17,395.556],[285.221,386.467],[262.49,378.269],[240.398,371.045],[218.256,366.005],[197.474,362.544],[179.314,359.923],[164.059,358.176],[151.862,357.37],[142.774,357.554],[136.742,358.798],[133.634,361.2],[133.265,364.795],[135.415,369.667]];
const get=s=>document.querySelector(".weaver-study "+s);
const r=get('#time');
r.oninput=()=>{
const n=+r.value,l=Math.floor(n/6),a=path[l],b=path[(l+1)%path.length];
const [x,y]=a.map((v,k)=>v+(b[k]-v)*(n%6)/6);
get('#needle').setAttribute('transform','translate('+x+' '+y+')');
get('#frame').value=String(n).padStart(3,'0');
get('#seconds').value=(n/60).toFixed(2)+' s';
};
r.oninput();
for(const b of document.querySelectorAll('button[data-flip]')){
 b.onclick=()=>{
 const fig=b.closest('figure'),on=b.getAttribute('aria-pressed')!=='true';
 b.setAttribute('aria-pressed',String(on));b.textContent=on?b.dataset.back:b.dataset.flip;
 fig.classList.toggle('changed',on);
 }
}
const v=get('video'), play=get('#play'),still=get('#still');
function label(){play.textContent=v.ended?('Replay'):v.paused?(v.currentTime>0?('Resume'):('Play one cycle')):('Pause')}
v.onplay=v.onended=v.onpause=label;
play.onclick=async()=>{
 if(!v.paused){v.pause();return;}
 if(v.ended)v.currentTime=0;
 try{await v.play();v.classList.add('visible');still.hidden=false;}catch(e){label();play.textContent='Retry';}
};
still.onclick=()=>{v.pause();v.currentTime=0;v.classList.remove('visible');still.hidden=true;label()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)v.pause()});
})();
