(function(){
var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
var bgOn = !reduced;
const motionButton = document.getElementById('motion-toggle');
motionButton.textContent = reduced ? '播放动态' : '暂停动态';
motionButton.setAttribute('aria-pressed', String(reduced));
motionButton.addEventListener('click', function(){
  if(reduced){ reduced = false; bgOn = true; } else { bgOn = !bgOn; }
  motionButton.textContent = bgOn ? '暂停动态' : '播放动态';
  motionButton.setAttribute('aria-pressed', String(!bgOn));
});
  (function(){
    var canvas = document.getElementById('figure-canvas');
    var stage = document.getElementById('figure-wrap');
    var gl = canvas.getContext('webgl', {antialias:false, alpha:true, premultipliedAlpha:true});
    if(!gl){ motionButton.hidden = true; return; }

    var FULLSCREEN_VS = 'attribute vec2 aPos; void main(){ gl_Position = vec4(aPos,0.0,1.0); }';
    var GLASS_FS = [
      'precision highp float;',
      'uniform vec2 uRes; uniform float uAspect; uniform float uTanHalf;',
      'uniform sampler2D uPlate; uniform vec2 uPlateFit; uniform float uHasPlate;',
      'uniform sampler2D uEnv; uniform sampler2D uSDF;',
      'uniform mat3 uRot; uniform mat3 uRotT; uniform vec3 uCenter; uniform float uScale; uniform float uBoundR;',
      'uniform float uShape; uniform float uHalfDepth; uniform float uBevel; uniform float uTorusTube;',
      'uniform vec2 uLogoHalf; uniform float uSdfUnits;',
      'uniform float uDisp; uniform float uFrost; uniform vec3 uTint;',
      'const float PI = 3.14159265359;',
      'const float CORE_REFRACT = 1.0;',
      'const float IOR = 1.5;',
      'const float THICKNESS = 2.0;',
      'float sdCross(vec2 p, vec2 b){ p = abs(p); p = (p.y > p.x) ? p.yx : p.xy; vec2 q = p - b; float k = max(q.y,q.x); vec2 w = (k>0.0)?q:vec2(b.y-p.x,-k); return sign(k)*length(max(w,0.0)); }',
      'vec2 r45(vec2 p){ const float c=0.7071067811865476; return vec2((p.x+p.y)*c,(p.y-p.x)*c); }',
      'float sdLogo(vec2 p){ vec2 uv = p/(2.0*uLogoHalf)+0.5; uv.y = 1.0-uv.y; vec2 e = abs(p)-uLogoHalf; float dBox = length(max(e,0.0))+min(max(e.x,e.y),0.0); float dTex=(0.5-texture2D(uSDF,clamp(uv,0.0,1.0)).r)*2.0*uSdfUnits; return max(dTex,dBox); }',
      'float extrudeRound(float d2, float pz, float hd, float r){ vec2 q=vec2(d2+r,abs(pz)-hd+r); return min(max(q.x,q.y),0.0)+length(max(q,0.0))-r; }',
      'float map(vec3 p){',
      '  if (uShape < 0.5) { return extrudeRound(sdCross(r45(p.xy),vec2(1.3,0.35)), p.z, uHalfDepth, uBevel); }',
      '  else if (uShape < 1.5) { vec2 q=vec2(length(p.xy)-0.8,p.z); return length(q)-uTorusTube; }',
      '  else if (uShape < 2.5) { return length(p)-1.2; }',
      '  return extrudeRound(sdLogo(p.xy), p.z, uHalfDepth, uBevel);',
      '}',
      'vec3 mapNormal(vec3 p){ const float e=0.0015; vec2 k=vec2(1.0,-1.0); return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e)); }',
      'vec4 plate(vec2 screenUv){ if (uHasPlate < 0.5) return vec4(0.0); vec2 uv=(screenUv-0.5)*uPlateFit+0.5; return texture2D(uPlate, clamp(uv,0.0,1.0)); }',
      'float rand(vec2 co){ return fract(sin(dot(co.xy,vec2(12.9898,78.233)))*43758.5453); }',
      'void main(){',
      '  vec2 screenUv = gl_FragCoord.xy / uRes;',
      '  vec2 ndc = screenUv*2.0-1.0;',
      '  vec3 D = normalize(vec3(ndc.x*uTanHalf*uAspect, ndc.y*uTanHalf, -1.0));',
      '  vec3 rd = normalize(uRotT*D);',
      '  vec3 ro = (uRotT*-uCenter)/uScale;',
      '  float bb = dot(ro,rd); float cc = dot(ro,ro)-uBoundR*uBoundR; float hh = bb*bb-cc;',
      '  if (hh < 0.0) discard;',
      '  hh = sqrt(hh); float t = max(-bb-hh,0.0); float tMax = -bb+hh;',
      '  bool hit = false;',
      '  for (int i=0;i<80;i++){ if (t>tMax) break; float d=map(ro+rd*t); if (d<0.0009){ hit=true; break; } t += d*0.9; }',
      '  if (!hit) discard;',
      '  vec3 pObj = ro+rd*t; vec3 nObj = mapNormal(pObj);',
      '  vec3 vP = uCenter + uScale*(uRot*pObj); vec3 normal = normalize(uRot*nObj); vec3 viewDir = normalize(-vP);',
      '  float fresnel = pow(1.0-max(dot(normal,viewDir),0.0),4.0);',
      '  float coreFactor = pow(max(dot(normal,viewDir),0.0),2.0);',
      '  vec2 lensOffset = (screenUv-0.5)*(CORE_REFRACT*0.15)*coreFactor;',
      '  vec3 refractView = refract(-viewDir, normal, 1.0/IOR);',
      '  vec2 offset = refractView.xy*(THICKNESS*0.1)-lensOffset;',
      '  vec3 reflectDir = reflect(-viewDir, normal);',
      '  vec2 equirectUv = vec2(atan(reflectDir.z,reflectDir.x)/(2.0*PI)+0.5, asin(clamp(reflectDir.y,-1.0,1.0))/PI+0.5);',
      '  vec3 reflection = texture2D(uEnv, equirectUv).rgb*3.1;',
      '  vec3 transmission = vec3(0.0); float bgAlpha = 0.0;',
      '  vec2 uvR = screenUv+offset*(1.0+uDisp); vec2 uvG = screenUv+offset; vec2 uvB = screenUv+offset*(1.0-uDisp);',
      '  if (uFrost > 0.001) {',
      '    float rnd = rand(screenUv)*6.2831853; const int SAMPLES=24; const float GOLDEN_ANGLE=2.39996323;',
      '    float radius=0.0; float radiusStep=1.0/float(SAMPLES); float blurMultiplier=uFrost*0.025;',
      '    for (int i=0;i<SAMPLES;i++){ float theta=float(i)*GOLDEN_ANGLE+rnd; radius+=radiusStep; vec2 bo=vec2(cos(theta),sin(theta))*radius*blurMultiplier;',
      '      transmission.r += plate(uvR+bo).r; vec4 g=plate(uvG+bo); transmission.g+=g.g; bgAlpha+=g.a; transmission.b += plate(uvB+bo).b; }',
      '    transmission /= float(SAMPLES); bgAlpha /= float(SAMPLES);',
      '  } else {',
      '    transmission.r = plate(uvR).r; vec4 g=plate(uvG); transmission.g=g.g; bgAlpha=g.a; transmission.b=plate(uvB).b;',
      '  }',
      '  transmission *= uTint;',
      '  vec3 clearGlassTint = mix(uTint, reflection, 0.5);',
      '  transmission = mix(clearGlassTint, transmission, bgAlpha);',
      '  vec3 finalColor = mix(transmission, reflection, max(fresnel*0.8, 0.14));',
      '  float baseAlpha = max(0.25, fresnel*0.85);',
      '  float outAlpha = mix(baseAlpha, 1.0, bgAlpha);',
      '  gl_FragColor = vec4(finalColor, outAlpha);',
      '}'
    ].join('\n');

    function compile(type, src){
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ console.warn('glass shader:', gl.getShaderInfoLog(s)); gl.deleteShader(s); return null; }
      return s;
    }
    function link(vs, fs){
      var v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fs);
      if(!v || !f) return null;
      var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
      gl.deleteShader(v); gl.deleteShader(f);
      if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.warn('glass link:', gl.getProgramInfoLog(p)); return null; }
      return p;
    }

    var glassProg = link(FULLSCREEN_VS, GLASS_FS);
    if(!glassProg){ motionButton.hidden = true; return; }

    var u = {
      res: gl.getUniformLocation(glassProg,'uRes'), aspect: gl.getUniformLocation(glassProg,'uAspect'),
      tanHalf: gl.getUniformLocation(glassProg,'uTanHalf'), plate: gl.getUniformLocation(glassProg,'uPlate'),
      plateFit: gl.getUniformLocation(glassProg,'uPlateFit'), hasPlate: gl.getUniformLocation(glassProg,'uHasPlate'),
      env: gl.getUniformLocation(glassProg,'uEnv'), sdf: gl.getUniformLocation(glassProg,'uSDF'),
      rot: gl.getUniformLocation(glassProg,'uRot'), rotT: gl.getUniformLocation(glassProg,'uRotT'),
      center: gl.getUniformLocation(glassProg,'uCenter'), scale: gl.getUniformLocation(glassProg,'uScale'),
      boundR: gl.getUniformLocation(glassProg,'uBoundR'), shape: gl.getUniformLocation(glassProg,'uShape'),
      halfDepth: gl.getUniformLocation(glassProg,'uHalfDepth'), bevel: gl.getUniformLocation(glassProg,'uBevel'),
      torusTube: gl.getUniformLocation(glassProg,'uTorusTube'), logoHalf: gl.getUniformLocation(glassProg,'uLogoHalf'),
      sdfUnits: gl.getUniformLocation(glassProg,'uSdfUnits'), disp: gl.getUniformLocation(glassProg,'uDisp'),
      frost: gl.getUniformLocation(glassProg,'uFrost'), tint: gl.getUniformLocation(glassProg,'uTint')
    };
    var aPos = gl.getAttribLocation(glassProg, 'aPos');
    var quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);

    function makeTex(wrap){
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,0]));
      return t;
    }
    var plateTex = makeTex(gl.CLAMP_TO_EDGE); // backdrop.type "Text": baked below, sampled for glass refraction
    var sdfTex = makeTex(gl.CLAMP_TO_EDGE);   // never sampled (shape is fixed to Torus, not Logo)
    var envTex = makeTex(gl.REPEAT);

    // ---- backdrop plate: bake the same "VOID / GRID" wordmark shown behind
    // the ring (see .figure-bgtext) onto an opaque canvas the size of the
    // WebGL canvas's own pixel buffer, so the ring's raymarched surface
    // refracts and disperses that text exactly where it crosses it, while the
    // flat DOM copy still shows through everywhere the ray misses the torus
    // (ported logic: "TEXT BACKDROP" — grounded with an opaque fill matching
    // the page bg so the glass reads as real glass instead of falling to its
    // clear-glass branch). Sized independently of the DOM copy (larger, and
    // spanning both lines) so the ring — which only covers a modest patch of
    // the hero — actually has type running through it to refract, the way the
    // source component's own demo art is framed tight on the glass body. ----
    var bgTextSpans = Array.prototype.slice.call(document.querySelectorAll('.figure-bgtext span'));
    var needsRender = true;
    var plateBaked = { w: 0, h: 0 };
    function bakePlate(){
      if(vw < 2 || vh < 2) return;
      if(plateBaked.w === vw && plateBaked.h === vh) return;
      needsRender = true;
      plateBaked.w = vw; plateBaked.h = vh;
      var c = document.createElement('canvas'); c.width = vw; c.height = vh;
      var ctx2 = c.getContext('2d');
      var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#090c11';
      ctx2.fillStyle = bg; ctx2.fillRect(0,0,vw,vh);
      var lines = bgTextSpans.length ? bgTextSpans.map(function(s){ return s.textContent; }) : ['VOID','GRID'];
      // sized off the ring's own footprint (min(vw,vh)) rather than the DOM
      // span's font-size, so the type reliably spans the tube regardless of
      // how wide/short the hero box is.
      var fontPx = Math.min(vw, vh) * 0.44;
      var lineH = fontPx * 0.92;
      ctx2.font = '700 ' + fontPx + 'px Helvetica Neue, sans-serif';
      ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
      ctx2.fillStyle = '#c8c7bf';
      var top = vh/2 - ((lines.length-1) * lineH)/2;
      for(var i=0;i<lines.length;i++){ ctx2.fillText(lines[i], vw/2, top + i*lineH); }
      gl.bindTexture(gl.TEXTURE_2D, plateTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    }
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(function(){ plateBaked.w = 0; plateBaked.h = 0; bakePlate(); });
    }

    // studio softbox reflection map, ported verbatim from buildEnvCanvas()
    (function buildEnv(){
      var c = document.createElement('canvas'); c.width = 1024; c.height = 512;
      var ctx2 = c.getContext('2d');
      ctx2.fillStyle = '#1a1a1a'; ctx2.fillRect(0,0,1024,512);
      function softbox(x,y,w,h,intensity){
        var grd = ctx2.createLinearGradient(x,y,x,y+h);
        grd.addColorStop(0, 'rgba(255,255,255,'+intensity+')');
        grd.addColorStop(1, 'rgba(50,50,50,'+(intensity*0.2)+')');
        ctx2.fillStyle = grd; ctx2.shadowColor = '#ffffff'; ctx2.shadowBlur = 80;
        ctx2.beginPath();
        if(ctx2.roundRect) ctx2.roundRect(x,y,w,h,60); else ctx2.rect(x,y,w,h);
        ctx2.fill();
      }
      softbox(50,100,300,312,1); softbox(674,100,300,312,1); softbox(350,-50,324,150,0.9);
      ctx2.shadowBlur = 0;
      gl.bindTexture(gl.TEXTURE_2D, envTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    })();

    // ---- matrices, ported verbatim ----
    function rotYX(yaw, pitch){
      var cy=Math.cos(yaw), sy=Math.sin(yaw), cx=Math.cos(pitch), sx=Math.sin(pitch);
      var m = new Float32Array(9);
      m[0]=cy; m[1]=0; m[2]=-sy;
      m[3]=sy*sx; m[4]=cx; m[5]=cy*sx;
      m[6]=sy*cx; m[7]=-sx; m[8]=cy*cx;
      return m;
    }
    function transpose3(m){
      var o = new Float32Array(9);
      o[0]=m[0]; o[1]=m[3]; o[2]=m[6]; o[3]=m[1]; o[4]=m[4]; o[5]=m[7]; o[6]=m[2]; o[7]=m[5]; o[8]=m[8];
      return o;
    }

    // ---- tilt tween: replaces motion's animate()/motionValue with a plain
    // requestAnimationFrame tween (duration 0.6s, ease-out — matches TILT_EASING) ----
    function makeTween(){
      var current = 0, start = 0, target = 0, t0 = 0, raf = null;
      function ease(t){ return 1 - Math.pow(1-t, 3); }
      function tick(now){
        var t = Math.min(1, (now - t0) / 600);
        current = start + (target - start) * ease(t);
        raf = t < 1 ? requestAnimationFrame(tick) : null;
      }
      return {
        get: function(){ return current; },
        set: function(v){ target = v; start = current; t0 = performance.now(); if(!raf) raf = requestAnimationFrame(tick); },
        stop: function(){ if(raf) cancelAnimationFrame(raf); raf = null; start = current; }
      };
    }
    var tiltXT = makeTween(), tiltYT = makeTween();
    var TILT_RANGE = 0.5, DRAG_GAIN = 0.01;
    var baseYaw = 0, basePitch = 0, dragging = false, lastX = 0, lastY = 0;

    function onPointerMove(e){
      if(reduced || (!dragging && !stage.contains(e.target))) return;
      if(dragging){
        baseYaw += (e.clientX - lastX) * DRAG_GAIN;
        basePitch += (e.clientY - lastY) * DRAG_GAIN;
        basePitch = Math.max(-1.4, Math.min(1.4, basePitch));
        lastX = e.clientX; lastY = e.clientY;
        return;
      }
      var r = canvas.getBoundingClientRect();
      tiltXT.set((((e.clientX-r.left)/Math.max(r.width,1))*2-1) * TILT_RANGE);
      tiltYT.set((-((e.clientY-r.top)/Math.max(r.height,1))*2+1) * TILT_RANGE);
    }
    function onPointerDown(e){ dragging = true; lastX = e.clientX; lastY = e.clientY; try{ stage.setPointerCapture(e.pointerId); }catch(err){} }
    function onPointerUp(){ dragging = false; }
    function onLeave(){ if(!dragging){ tiltXT.set(0); tiltYT.set(0); } }
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    // ---- sizing ----
    var vw = 1, vh = 1;
    function resize(){
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var cw = canvas.clientWidth || stage.clientWidth || 1, ch = canvas.clientHeight || stage.clientHeight || 1;
      var w = Math.max(1, Math.round(cw*dpr)), h = Math.max(1, Math.round(ch*dpr));
      if(w === vw && h === vh) return;
      vw = w; vh = h; canvas.width = w; canvas.height = h;
      bakePlate();
    }
    var ro2 = new ResizeObserver(resize);
    ro2.observe(canvas);
    resize();

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);

    // ---- shape + backdrop: fixed to Torus / None for this build ----
    var SHAPE_ID = 1;           // Torus
    var DEPTH_PROP = 62, SIZE_PROP = 42;
    var SPEED = 18, DIR = 1;    // gentler than the source's default 100 — a portfolio hero, not a product demo
    var FOV = (45*Math.PI)/180, CAM_DIST = 5;
    var SPIN_YAW = 0.5, SPIN_PITCH = 0.2, IDLE_FLOAT = 0.05;

    function accentTint(){
      var hex = '4fd8ff'; // Preserve the original glass tint independently of page colors.
      var r = parseInt(hex.substr(0,2),16)/255, g = parseInt(hex.substr(2,2),16)/255, b = parseInt(hex.substr(4,2),16)/255;
      // blend toward white so the body reads as clear crystal, not tinted plastic
      return [0.9+r*0.1, 0.9+g*0.1, 0.9+b*0.1];
    }

    var inView = true;
    new IntersectionObserver(function(entries){ inView = entries[0].isIntersecting; }).observe(stage);
    var prev = performance.now(), elapsed = 0;
    function frame(now){
      if (!gl.isContextLost()) requestAnimationFrame(frame);
      if(gl.isContextLost() || document.hidden || !inView || (!bgOn && !needsRender)) return;
      needsRender = false;
      var dt = bgOn ? Math.min((now-prev)/1000, 0.05) : 0; prev = now;
      if(!reduced) elapsed += dt;

      var tiltX = tiltXT.get(), tiltY = tiltYT.get();
      var spin = reduced ? 0 : (SPEED/50) * DIR;
      if(!reduced){ baseYaw += spin*SPIN_YAW*dt; basePitch += spin*SPIN_PITCH*dt; }

      var yaw = baseYaw + tiltX;
      var pitch = Math.max(-1.45, Math.min(1.45, basePitch - tiltY));
      var rot = rotYX(yaw, pitch), rotT = transpose3(rot);

      var halfFrame = CAM_DIST * Math.tan(FOV/2);
      var targetHalf = Math.max(0.02, SIZE_PROP/100) * halfFrame;
      var nativeDepth = Math.max(0, DEPTH_PROP/100);
      var torusTube = Math.max(0.02, nativeDepth*0.5);
      var refHalf = 0.8 + torusTube;
      var boundR = 0.8 + torusTube;
      var scale = targetHalf/refHalf;
      var floatY = reduced ? 0 : Math.sin(elapsed*2)*IDLE_FLOAT;

      resize();
      gl.viewport(0,0,vw,vh);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);

      gl.useProgram(glassProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, plateTex); gl.uniform1i(u.plate, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, envTex); gl.uniform1i(u.env, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sdfTex); gl.uniform1i(u.sdf, 2);

      gl.uniform2f(u.res, vw, vh);
      gl.uniform1f(u.aspect, vw/vh);
      gl.uniform1f(u.tanHalf, Math.tan(FOV/2));
      gl.uniform2f(u.plateFit, 1, 1);
      gl.uniform1f(u.hasPlate, 1);
      gl.uniformMatrix3fv(u.rot, false, rot);
      gl.uniformMatrix3fv(u.rotT, false, rotT);
      gl.uniform3f(u.center, 0, floatY, -CAM_DIST);
      gl.uniform1f(u.scale, scale);
      gl.uniform1f(u.boundR, boundR);
      gl.uniform1f(u.shape, SHAPE_ID);
      gl.uniform1f(u.halfDepth, nativeDepth*0.5);
      gl.uniform1f(u.bevel, 0.025);
      gl.uniform1f(u.torusTube, torusTube);
      gl.uniform2f(u.logoHalf, 1, 1);
      gl.uniform1f(u.sdfUnits, 1);
      gl.uniform1f(u.disp, 85/1000); // more chromatic separation at the rim — a crystal-prism cue
      gl.uniform1f(u.frost, 0.6); // near-zero blur: polished/clear rather than frosted-sandblasted
      var tint = accentTint();
      gl.uniform3f(u.tint, tint[0], tint[1], tint[2]);

      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    stage.closest('.figure-stage').classList.remove('has-static-ring');
    requestAnimationFrame(frame);
  })();

})();
