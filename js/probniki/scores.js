// A plate is a score of pen passes in fixed paper units. Tracks sharing
// a start time are separate nibs on the same carriage.
const PenScores = (() => {
  const {sin,cos,PI,exp,sqrt} = Math;
  const tau = 2*PI;
  const paper = [1200,960];
  const colors = {
    light:['#112850','#0039ee','#f04424','#498bc7'],
    dark:['#f5f0e2','#719aff','#ff6749','#b4defe']
  };
  const id = [
    ['probot','I let two pendulums disagree. Move near my pen to bend the line.',34,8],
    ['signal','I send the same message in both directions.',22,9],
    ['arc','I build bridges, starting at opposite banks.',22,11],
    ['tide','I keep a record of the sea, one swell at a time.',20,12],
    ['beacon','I sweep the horizon for a reply.',17,10],
    ['phase','One of my two clocks always runs a little fast.',24,10],
    ['flux','I follow the currents between invisible magnets.',21,11],
    ['halo','I measure a planet one latitude at a time.',24,11],
    ['prism','I split a ray into a stack of impossible triangles.',18,9],
    ['bloom','I grow a flower from a single turn of the pen.',30,9],
    ['sonar','I listen for echoes on either side of the silence.',18,9],
    ['kepler','I send small moons around a wandering sun.',26,10],
    ['twin','Two pens, two tempos. We keep meeting in the middle.',23,10],
    ['pleat','I crease a sheet of lines until it looks like silk.',20,10],
    ['pulse','I draw in short bursts. Move across the paper to change the beat.',19,13],
    ['fold','I draw only straight lines. Watch them bend.',19,16],
    ['reed','I lean into the wind, then spring back.',23,10],
    ['scope','I magnify a tiny patch of space. Move to steer my lens.',21,11],
    ['bell','I ring once and trace the sound as it fades.',19,12],
    ['gyro','I balance a spinning wheel on a tilted axis.',25,10]
  ];
  const entries = Object.fromEntries(id.map(([key,voice,seconds,beats])=>[key,{voice,seconds,beats}]));
  function score(key, seed) {
    const {seconds,beats,voice} = entries[key];
    let state = seed;
    const random = () => ((state = (Math.imul(state,1664525)+1013904223)>>>0) / 4294967296);
    const rand = (lo,hi) => lo+(hi-lo)*random();
    const choose = list => list[Math.floor(random()*list.length)];
    const phase = rand(0,tau), a=rand(-1,1), b=rand(-1,1), c=rand(-1,1);
    const paths = [];
    function pen(i,point,ink=0,width=2.1,steps=250,tip=0,offset=0){
      const xy = new Float64Array(2*(steps+1));
      for(let j=0;j<=steps;j++){
        const [x,y]=point(j/steps);
        xy[2*j]=x;xy[2*j+1]=y;
      }
      paths.push({beat:i%beats,offset,tip,xy,ink,width});
    }
    function family(n,draw){for(let i=0;i<n;i++)draw(i,i/(n-1),2*i/(n-1)-1)}
    const polar = (r,t) => [r*cos(t),r*sin(t)];
    const rot = (x,y,t) => [x*cos(t)-y*sin(t),x*sin(t)+y*cos(t)];
    const oval = (cx,cy,w,h,ang) => u=>{
      const [x,y]=rot(w*cos(tau*u),h*sin(tau*u),ang);
      return [cx+x,cy+y];
    };
    const bez = (A,B,C,D,t) => {
      const v=1-t;
      return [0,1].map(j=>v*v*v*A[j]+3*v*v*t*B[j]+3*v*t*t*C[j]+t*t*t*D[j]);
    };
    switch(key) {
      case 'probot': {
        // The original harmonic pair, coupled to a slowly precessing pen.
        const tilt = .24*a-.25, q=choose([2,3,4]), f=q+1;
        family(24,(i,s,v)=>{
          pen(i,u=>{
            const t=tau*u;
            const x=355*sin(q*t+phase+v*.59)+116*sin(t+1.3);
            const y=275*cos(f*t+v*(.25+.16*b))+98*cos(t+.8*c);
            return rot(x,y,tilt);
          },i>=20?2:0,1.96,760);
        });
        break;
      }
      case 'signal':
        family(36,(i,s,v)=>pen(i,u=>{
          const t=tau*u, mod=1+.09*sin(t*3+phase);
          return [494*cos(t)*(.96+.039*v),mod*(218+97*v)*sin(2*t+.45*v+.1*a)+60*b*sin(t)];
        },i%9===8?0:1,2.1,400));
        break;
      case 'arc': {
        const joint=135*a;
        family(33,(i,s,v)=>{
          for(const d of [-1,1]){
            pen(i,t=>bez([d*(545-173*s),270+65*v],
              [d*(500+120*v),-460+110*v],[joint+d*160,-540-70*v+115*b*d],
              [joint+d*(235*v+115),316-65*v], t),d<0?0:i<5?2:3,2.4,166,d>0?1:0);
          }
        });break;
      }
      case 'tide':
        family(60,(i,s,v)=>pen(i,u=>{
          const x=(i%2?1-u:u);
          const t=x*tau;
          const tide=sin(t*(1.12+.18*b)+phase+v*1.04)*106+61*cos(t*2.15+.62*v+1.8*c);
          const drift=sin(PI*x)*v*67*cos(t*1.45+a);
          return [1040*(x-.5),tide+215*v+drift+22*sin(t*3+v*2.3)];
        },i>54?0:i<22?3:1,2.3,210));
        break;
      case 'beacon': {
        const sweep=.52+a*.38, tilt=b*.64;
        family(50,(i,s,v)=>pen(i,u=>{
          const t=(.08+1.83*u)*PI+tilt+sweep*v;
          const r=62+346*s;
          return [r*cos(t)+95*s*a,r*sin(t)-62*s*b];
        },i%10===9?0:2,2.5,300));
        family(10,(i,s)=>pen(i,u=>polar(23+u*(355+50*b),tilt+(s-.5)*sweep*1.3),0,1.9,32));
        break;
      }
      case 'phase':
        family(30,(i,s,v)=>{
          for(const d of [-1,1]){
            const ang=.49*d*v+.3*a;
            pen(i,oval(d*(157+46*b)+v*80,48*c*d,320+58*v,260-95*v,ang),d<0?1:2,2.0,265,d>0?1:0);
          }
        });break;
      case 'flux': {
        const twist=rand(.76,1.32);
        family(55,(i,s,v)=>pen(i,u=>{
          let x=530*v, y=845*(u-.5);
          for(const d of [1,-1]){
            const cx=207*d+61*b,cy=143*d*a;
            const h=exp(-((x-cx)**2+(y-cy)**2)/61000);
            const p=rot(x-cx,y-cy,twist*d*4.2*h);
            x=cx+p[0];y=cy+p[1];
          }
          return rot(x,y,.23*c);
        },i%11===5?2:i%11===4?0:1,2.25,340));break;
      }
      case 'halo': {
        const tilt=.4*a-.28;
        family(44,(i,s,v)=>{
          const r=393*sqrt(1-.992*v*v);
          pen(i,t=>rot(r*cos(tau*t),360*v+r*(.33+.14*b)*sin(tau*t),tilt),i>35?2:0,2.45,220);
        });
        family(11,(i,s)=>pen(i,oval(0,0,550-s*68,78+49*s,-.30+c*.21),1,2.3,256));
        break;
      }
      case 'prism':
        family(45,(i,s,v)=>{
          const vs=[0,1,2].map(j=>{
            const t=j*tau/3-PI/2+s*(.86+.44*a)+b*.45;
            const r=420-258*s;
            return [r*cos(t)*1.13+100*v*c,r*sin(t)-32*v];
          });
          pen(i,t=>{
            const j=Math.min(2,Math.floor(t*3));
            return vs[j].map((p,l)=>p+(vs[(j+1)%3][l]-p)*(t*3-j));
          },i>36?2:i<17?0:1,2.8,150);
        });break;
      case 'bloom': {
        const petals = choose([4,5,6,7,8]), curl=rand(.43,1.02);
        family(27,(i,s,v)=>pen(i,u=>{
          const t=u*tau;
          const r=70+(.55+.45*s)*(202+158*cos(petals*t));
          return polar(r,t+curl*s+phase+.3*b*sin(t*petals));
        },i<5?2:i<18?1:3,2.15,700));
        break;
      }
      case 'sonar':
        family(27,(i,s,v)=>{
          for(const d of [-1,1]) pen(i,t=>{
            const r=sin(t*PI);
            return [d*(35+(280+70*b+185*s)*r),v*31+(155+73*c+184*s)*sin(tau*t)*r+54*b*r+96*a*d*r*r];
          },i===26?2:d<0?0:1,2.2,270,d>0?1:0);
        });break;
      case 'kepler': {
        const tilt=rand(-.72,-.18);
        family(30,(i,s,v)=>{
          const ang=v*(.46+.33*a)+tilt;
          const x=110*cos(ang),y=110*sin(ang);
          pen(i,oval(x,y,436+35*v,124+57*v+29*b,ang),i%10===9?2:0,2.45,300);
          const t=phase+s*2.18;
          const [dx,dy]=rot((436+35*v)*cos(t),(124+57*v+29*b)*sin(t),ang);
          pen(i,oval(x+dx,y+dy,17+s*11,17+s*11,0),1,2.45,60,1);
        });
        family(10,(i,s)=>pen(i,oval(-28,0,72+54*s,72+54*s,0),2,3,140));break;
      }
      case 'twin':
        family(20,(i,s,v)=>{
          for(const d of [-1,1]) pen(i,u=>{
            const t=u*tau;
            return [d*(198+230*sin(t*2+(.78+.29*c)*v+.42*b*d)+72*cos(t+phase)),(315+52*v)*cos(t+.38*d+.2*a)+36*sin(3*t+phase)];
          },d<0?1:2,2.65,364,d===1?1:0,d>0?.11:0);
        });break;
      case 'pleat':
        family(60,(i,s,v)=>pen(i,u=>{
          const t=tau*u, r=sin(PI*u);
          const x=v*(420+81*cos(t+phase))+130*r*sin(t+3*s+phase);
          return [x+80*a*cos(t),690*(u-.5)+95*sin(v*(7+b*1.5)+t*.51+phase)+58*c*v*v];
        },i<10?2:i>45?3:0,2.3,220));break;
      case 'pulse': {
        const f=choose([2,3,4]);
        family(52,(i,s,v)=>pen(i,u=>{
          const x=u*f+.4+.23*a;
          const k=x-Math.floor(x)-.5-.105*sin(v*2+x*1.7);
          const envelope=exp(-k*k*69);
          return [1030*(u-.5),205*v-204*envelope*cos(k*(17+b*9)+v*1.22)*(.76+.22*cos(tau*u+phase))];
        },i<13?0:2,2.35,450));break;
      }
      case 'fold':
        family(80,(i,s,v)=>{
          const points=[[-480+352*s,121+226*s],[-355+640*s,-350-36*cos(PI*s)], [170+308*s,240-340*s],[-121+230*s,134*v+120*a],[-480+352*s,121+226*s]];
          pen(i,t=>{
            const j=Math.min(3,Math.floor(4*t));
            return rot(...points[j].map((p,l)=>p+(points[j+1][l]-p)*(4*t-j)),.25*b);
          },i<12?2:i<50?1:0,1.9,112);
        });break;
      case 'reed':
        family(50,(i,s,v)=>pen(i,u=>{
          const t=PI*u;
          return [sin(t)*((395+51*a)*v+135*cos(t+phase))+(u-.6)*210*b,378*cos(t)-58*cos(v*5.2+t+phase)-45*v];
        },i%10===3?2:i<24?3:0,2.35,220));
        break;
      case 'scope':
        family(55,(i,s,v)=>pen(i,u=>{
          const x=530*(u*2-1),y=390*v;
          const dx=x-158*a,dy=y-118*b;
          const l=sqrt(dx*dx+dy*dy);
          const bulge=1+1.8*exp(-l*l/30800);
          const p=rot(dx*bulge,dy*bulge,2.4*exp(-l*l/56800));
          return [p[0]+158*a,p[1]+118*b];
        },i%11===2?2:i%11<3?1:0,2.5,365));break;
      case 'bell':
        family(48,(i,s,v)=>pen(i,u=>{
          const t=tau*u;
          return [1020*(u-.5),315*exp(-u*2.4)*sin((3+.4*a)*t+v*1.08+phase)+146*v+93*b*cos(t*.62+v)];
        },i%12<2?2:i<=20?1:3,2.6,320));
        break;
      case 'gyro':
        family(50,(i,s,v)=>{
          const tilt=v*(1.37+.53*b)+a;
          pen(i,oval(76*v,-60*a*v,399-49*v,113+76*cos(1.61*v),tilt),i>41?2:i<8?1:0,2.1,280);
        });break;
    }
    // Fit the completed plate just once. The viewport and pen can change independently.
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const {xy} of paths)for(let k=0;k<xy.length;k+=2){
      x0=Math.min(x0,xy[k]);x1=Math.max(x1,xy[k]);
      y0=Math.min(y0,xy[k+1]);y1=Math.max(y1,xy[k+1]);
    }
    const scale=Math.min(1030/(x1-x0),792/(y1-y0));
    for(const p of paths){
      for(let k=0;k<p.xy.length;k+=2){
        p.xy[k]=(p.xy[k]-(x0+x1)/2)*scale+600;
        p.xy[k+1]=(p.xy[k+1]-(y0+y1)/2)*scale+480;
      }
      p.end=-1;
    }
    return {key,seed,seconds,beats,paths,voice};
  }
  return {colors,paper,entries,score};
})();
