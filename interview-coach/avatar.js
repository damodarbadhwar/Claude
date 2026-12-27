/* Talking portrait. Warps one front-facing still in a WebGL shader:
   jaw and lips from text-derived mouth shapes, blinks, brows and head sway.
   Points are normalised [x, y] image coordinates. */
(() => {
  const VERT = `attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;
  const FRAG = `precision highp float;
varying vec2 v;uniform sampler2D img;uniform float asp;
uniform vec4 fit;            /* scale.xy, offset.xy from canvas to image */
uniform vec2 eL,eR,mL,mR;    /* aspect-corrected points */
uniform float open_,wide,blink,brow,roll;uniform vec2 sway;
vec3 tex(vec2 p){return texture2D(img,vec2(p.x/asp,p.y)).rgb;}
void main(){
  vec2 p=v*fit.xy+fit.zw;p.x*=asp;
  float D=distance(eL,eR);
  vec2 ux=normalize(eR-eL),uy=vec2(-ux.y,ux.x);
  vec2 mid=(eL+eR)*.5,mc=(mL+mR)*.5,head=mix(mid,mc,.35);
  /* head */
  vec2 h=p-head;
  float m=1.-smoothstep(1.2,3.,length(vec2(h.x,h.y*.8))/D);
  vec2 piv=mc+uy*D*1.4,r=p-piv;
  float a=roll*m;p=piv+vec2(r.x*cos(a)+r.y*sin(a),-r.x*sin(a)+r.y*cos(a))-sway*D*m;
  /* brows */
  vec2 b=vec2(dot(p-mid,ux),dot(p-mid,uy))/D;
  p+=uy*D*brow*.05*exp(-pow((b.y+.3)/.16,2.))*exp(-pow(b.x/.85,2.));
  /* mouth, in units of half its width */
  float w=distance(mL,mR)*.5;
  vec2 q=vec2(dot(p-mc,ux),dot(p-mc,uy))/w;
  float near=exp(-dot(q*vec2(.7,.8),q*vec2(.7,.8)));
  q.x/=1.+wide*.16*near;
  float seam=.07*(1.-q.x*q.x);if(abs(q.x)>1.)seam=0.;
  float t=q.y-seam,gw=.86;
  float gap=open_*.62*pow(max(0.,1.-pow(q.x/gw,2.)),.7);
  float up=.16*gap,lo=.84*gap;
  float inside=0.;vec2 s=q;
  if(t>lo){float k=t-lo;
    float jaw=open_*.5*exp(-pow(q.x/1.7,2.));
    float d=mix(lo,jaw,smoothstep(0.,1.1,k))*(1.-smoothstep(1.5,3.3,k));
    s.y=q.y-d;
  }else if(t<-up){float k=-up-t;s.y=q.y+up*(1.-smoothstep(0.,.8,k));}
  else inside=1.;
  vec3 c=tex(mc+(ux*s.x+uy*s.y)*w);
  if(gap>.004){
    float e=.035,in1=smoothstep(-up-e,-up+e,t)*(1.-smoothstep(lo-e,lo+e,t))*smoothstep(0.,.09,gap);
    vec3 dark=vec3(.20,.055,.065);
    float ty=(t+up);
    float teeth=(1.-smoothstep(.13,.17,ty))*smoothstep(.10,.24,gap)*(1.-smoothstep(.45,.8,abs(q.x)));
    vec2 tg=vec2(q.x/.5,(t-lo)/.24);
    float tongue=(1.-smoothstep(.6,1.,length(tg)))*smoothstep(.2,.4,gap);
    vec3 im=mix(dark,vec3(.62,.25,.26),tongue*.8);im=mix(im,vec3(.93,.90,.86),teeth);
    c=mix(c,im,in1);
  }
  /* lids */
  for(int i=0;i<2;i++){
    vec2 ec=i==0?eL:eR;
    vec2 e=vec2(dot(p-ec,ux)/(.27*D),dot(p-ec,uy)/(.115*D));
    float arch=1.-e.x*e.x;
    if(arch>0.&&blink>.01){
      float top=-1.2*sqrt(arch),line=mix(top,.72*arch,blink);
      if(e.y>top-.1&&e.y<line+.25){
        float f=clamp((e.y-top)/max(line-top,.01),0.,1.);
        vec3 lid=tex(ec+ux*e.x*.2*D+uy*(2.05+.3*f)*.115*D)*(.93+.04*f);
        float cover=smoothstep(top-.1,top+.12,e.y)*(1.-smoothstep(line-.06,line+.06,e.y));
        c=mix(c,lid,cover*smoothstep(0.,.18,arch));
        float lash=(1.-smoothstep(.06,.2,abs(e.y-line)))*smoothstep(.0,.3,arch)*smoothstep(.0,.25,blink);
        c=mix(c,vec3(.12,.07,.06),lash*.9);
      }
    }
  }
  gl_FragColor=vec4(c,1.);
}`;

  /* Mouth shape per sound: [open, wide, relative duration] */
  const V = {
    a:[.85,.15,1.2], e:[.5,.6,1], i:[.38,.75,.95], o:[.7,-.7,1.2], u:[.35,-.95,1.1], y:[.3,.6,.8],
    b:[0,0,.7], m:[0,0,.8], p:[0,0,.7], f:[.12,.2,.8], v:[.12,.2,.8], w:[.2,-.9,.8], r:[.28,-.4,.75],
    l:[.35,.2,.7], t:[.2,.3,.6], d:[.2,.3,.6], n:[.2,.3,.65], s:[.13,.5,.85], z:[.13,.5,.8], c:[.2,.3,.7],
    k:[.28,.1,.65], g:[.28,.1,.65], q:[.25,-.5,.7], h:[.4,.1,.55], j:[.22,-.4,.75], x:[.18,.4,.9],
  };
  function track(text) {
    const out = []; let t = 0, prev = '';
    for (const ch of text.toLowerCase()) {
      if (V[ch]) {
        if (ch === prev || (ch === 'e' && /\w/.test(prev) && 0)) { prev = ch; continue; }
        out.push([t, V[ch][0], V[ch][1]]); t += V[ch][2];
      } else if (/[.!?]/.test(ch)) { out.push([t, 0, 0]); t += 5.5; }
      else if (/[,;:—–]/.test(ch)) { out.push([t, 0, 0]); t += 3; }
      else if (ch === ' ') { t += .25; }
      else if (/\d/.test(ch)) { out.push([t, .6, .3]); t += 3; }
      prev = ch;
    }
    out.push([t, 0, 0]);
    return { keys: out, len: t };
  }

  class Portrait {
    /* fixed {w,h}: draw at that size, only when asked */
    constructor(canvas, fixed) {
      this.cv = canvas; this.fixed = fixed; this.mode = 'idle'; this.msPer = 78;
      this.o = 0; this.w = 0; this.br = 0; this.nextBlink = 1500; this.bl = 0; this.nod = 0;
      const gl = this.gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: false });
      this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!gl) return;
      const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
      const pr = this.pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.u = n => gl.getUniformLocation(pr, n);
      this.loc = {}; for (const n of ['asp','fit','eL','eR','mL','mR','open_','wide','blink','brow','roll','sway']) this.loc[n] = this.u(n);
      if (fixed) return;
      const loop = now => { requestAnimationFrame(loop); if (this.img && canvas.offsetParent) this.draw(now); };
      requestAnimationFrame(loop);
    }
    async load(src, pts) {
      let im = src; if (typeof src === 'string') { im = new Image(); im.src = src; await im.decode(); }
      const max = 2048, k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      this.pts = pts; this.img = c; const gl = this.gl;
      if (!gl) return;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER, gl.LINEAR],[gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    }
    /* speech */
    begin(text) { this.tr = track(text); this.at = 0; this.stamp = performance.now(); this.live = true; this.mode = 'speaking'; }
    seek(ms) { this.at = ms; this.stamp = performance.now(); }
    end(playedMs) {
      if (playedMs > 1200 && this.tr?.len > 20) this.msPer += (Math.min(140, Math.max(45, playedMs / this.tr.len)) - this.msPer) * .5;
      this.live = false; if (this.mode === 'speaking') this.mode = 'idle';
    }
    mouth(now) {
      if (!this.live || !this.tr) return [0, 0];
      /* after the last position report, run on for at most 400 ms */
      const t = (this.at + Math.min(400, now - this.stamp)) / this.msPer, k = this.tr.keys;
      if (t >= this.tr.len) return this.mode === 'speaking' ? [.12 + .12 * Math.sin(now / 70), .1] : [0, 0];
      let lo = 0, hi = k.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; k[m][0] <= t ? lo = m : hi = m - 1; }
      return [k[lo][1], k[lo][2]];
    }
    draw(now) {
      const gl = this.gl, cv = this.cv, dpr = Math.min(2, devicePixelRatio || 1);
      const W = this.fixed?.w || Math.round(cv.clientWidth * dpr), H = this.fixed?.h || Math.round(cv.clientHeight * dpr);
      if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const dt = Math.min(60, now - (this.last || now)); this.last = now;
      const ease = (c, t, ms) => c + (t - c) * (1 - Math.exp(-dt / ms));
      const [to, tw] = this.force || this.mouth(now);
      this.o = ease(this.o, to, to > this.o ? 38 : 52); this.w = ease(this.w, tw + (this.mood?.smile || 0) * (this.live ? .35 : 1), 90);
      if (now > this.nextBlink) { this.blinkAt = now; this.nextBlink = now + 2200 + Math.random() * 3600; }
      const bt = (now - (this.blinkAt || -1e4)) / 190; let bl = bt < 1 ? Math.sin(Math.PI * bt) : 0;
      if (this.forceBlink != null) bl = this.forceBlink;
      const talk = this.mode === 'speaking', think = this.mode === 'thinking', listen = this.mode === 'listening';
      const M = this.mood || { brow: 0, smile: 0, pace: 1 };
      this.br = ease(this.br, M.brow + (talk ? .35 + .5 * Math.sin(now / 900) : think ? .7 : listen ? .25 : 0) * (M.brow < 0 ? .5 : 1), 260);
      const s = this.still ? 0 : 1, k = (talk ? 1.5 : 1) * M.pace;
      const nod = listen ? Math.max(0, Math.sin(now / 5200 * 6.283)) ** 14 * Math.sin(now / 150) * .035 : 0;
      const sway = [(Math.sin(now / 2300) * .022 + Math.sin(now / 1370) * .010) * k * s, (Math.sin(now / 1900) * .014 * k + nod) * s];
      const roll = (Math.sin(now / 3100) * .010 * k + (think ? .02 : listen ? .012 : 0)) * s;
      const iw = this.img.width, ih = this.img.height, asp = iw / ih, P = this.pts;
      /* cover, with the face kept in frame */
      const cA = W / H, fx = cA > asp ? 1 : cA / asp, fy = cA > asp ? asp / cA : 1, z = .94;
      const cx = (P[0][0] + P[1][0]) / 2, cy = P[0][1] * .45 + P[2][1] * .55 + .06;
      const ox = Math.max(0, Math.min(1 - fx * z, cx - fx * z / 2)), oy = Math.max(0, Math.min(1 - fy * z, cy - fy * z / 2));
      gl.viewport(0, 0, W, H); const L = this.loc, pt = (n, q) => gl.uniform2f(L[n], q[0] * asp, q[1]);
      gl.uniform1f(L.asp, asp); gl.uniform4f(L.fit, fx * z, fy * z, ox, oy);
      pt('eL', P[0]); pt('eR', P[1]); pt('mL', P[2]); pt('mR', P[3]);
      gl.uniform1f(L.open_, this.o); gl.uniform1f(L.wide, this.w); gl.uniform1f(L.blink, bl); gl.uniform1f(L.brow, this.br);
      gl.uniform1f(L.roll, roll); gl.uniform2f(L.sway, sway[0], sway[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
  window.Portrait = Portrait;
})();
