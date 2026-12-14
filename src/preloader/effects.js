// A short-lived WebGL2 quad over the match. No second Three.js scene.
function flameQuad(box) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, depth: false, antialias: false });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, `#version 300 es
      out vec2 uv;
      void main(){
        uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
        gl_Position = vec4(uv*2.-1.,0.,1.);
      }`],
    [gl.FRAGMENT_SHADER, __FLAME__]
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const time = gl.getUniformLocation(program, 'time');
  canvas.className = 'flf-flame';
  canvas.setAttribute('aria-hidden', 'true');
  box.querySelector('.flf-flame').replaceWith(canvas);
  canvas.width = Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 1.5));
  canvas.height = Math.round(canvas.width * 1.5);
  gl.viewport(0, 0, canvas.width, canvas.height);
  return {
    render(t) {
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}

export function upgrade(box) {
  const sparks = document.createElement('canvas');
  sparks.className = 'flf-sparks';
  sparks.setAttribute('aria-hidden','true');
  box.append(sparks);
  const ctx = sparks.getContext('2d');
  const flame = flameQuad(box);
  const particles = [];
  const mobile = matchMedia('(pointer:coarse),(max-width:600px)').matches;
  const cap = mobile ? 20 : 38;
  let w, h, budget = 0;
  function resize() {
    const ratio = Math.min(devicePixelRatio, 1.5);
    w = sparks.clientWidth;
    h = sparks.clientHeight;
    sparks.width = Math.round(w * ratio);
    sparks.height = Math.round(h * ratio);
    ctx.scale(ratio, ratio);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
  }
  resize();
  window.addEventListener('resize', resize);
  function emit(p, burst) {
    const a = burst ? Math.random()*5.9-4.5 : 2.34 + Math.random()*1.32;
    const v = (burst ? 115 : 78) + Math.random()*(burst ? 260 : 150);
    particles.push({
      x: w*(.312+.376*p), y: h*(burst ? .436 : .497),
      vx: Math.cos(a)*v, vy: Math.sin(a)*v,
      life: .13+Math.random()*(burst ? .6 : .33), age: 0, size: .65 + Math.random()*1.12
    });
  }
  return {
    tick(p, delta, dt, lit) {
      budget += delta*(mobile ? 52 : 95);
      while (budget >= 1 && particles.length < cap) { emit(p,false); budget--; }
      budget = Math.min(budget,1);
      ctx.clearRect(0,0,w,h);
      for (let i=particles.length-1;i>=0;i--) {
        const s = particles[i];
        s.age += dt;
        if (s.age > s.life) { particles.splice(i,1); continue; }
        s.vy += 440*dt;
        s.x += s.vx*dt;
        s.y += s.vy*dt;
        const energy = 1 - s.age/s.life;
        ctx.globalAlpha = Math.sqrt(energy);
        ctx.strokeStyle = energy>.73 ? '#ffefbe' : energy>.4 ? '#ffae35' : '#fa5406';
        ctx.lineWidth = s.size;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x-s.vx*.041*energy, s.y-s.vy*.041*energy);
        ctx.stroke();
      }
      if (lit>=0) flame?.render(lit);
    },
    burst() { while (particles.length<cap) emit(1,true); },
    dispose() { window.removeEventListener('resize',resize); flame?.dispose(); }
  };
}