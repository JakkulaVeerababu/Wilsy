// The homepage hero's moving light: slow folds of light over the brand blue, drawn on a small canvas
// behind the text. Decorative. The CSS gradient underneath is the full fallback, so nothing is lost without
// WebGL. It draws at reduced size and 30 frames a second, stops when the hero or the tab is out of view,
// draws one still frame with reduced motion, and is skipped when the visitor asks to save data.
const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform float time;uniform vec2 pointer;uniform float dark;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p=p*2.03+17.1;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/size;float ratio=size.x/size.y;vec2 p=vec2((uv.x-.5)*ratio,uv.y-.5);
  vec2 q=mat2(.93,.37,-.37,.93)*p;
  float warp=fbm(vec2(q.x*1.05+time*.045,q.y*.42-time*.03));
  float wave=.5+.5*sin(q.x*4.2+warp*7.5+time*.12);
  float sheen=pow(wave,4.),fine=pow(.5+.5*sin(q.x*9.+warp*13.-time*.16),10.),shade=pow(1.-wave,3.);
  vec3 col=mix(vec3(.31,.49,.965),vec3(.125,.27,.91),smoothstep(0.,1.05,uv.y+(warp-.45)*.3));
  // Calmer in the middle, where the headline sits.
  float edge=smoothstep(.12,.95,abs(p.x)/(.5*max(ratio,1.)));
  col*=1.-shade*mix(.1,.2,edge);
  col+=vec3(.72,.86,1.)*(sheen*mix(.055,.27,edge)+fine*mix(.0,.1,edge));
  // Sky and peach light at the right edge.
  float r=.5*ratio;
  col=mix(col,vec3(.59,.85,.93),.9*smoothstep(1.,0.,length((p-vec2(r+.04+.03*sin(time*.2),-.42))/vec2(.62,.44))));
  col=mix(col,vec3(.95,.76,.71),.6*smoothstep(1.,0.,length((p-vec2(r+.02,-.04+.04*sin(time*.17)))/vec2(.36,.3))));
  col+=vec3(.45,.6,1.)*.13*exp(-7.*dot(p-pointer,p-pointer));
  col=mix(col,vec3(dot(col,vec3(.2,.3,.5)))*vec3(.13,.24,.62)+vec3(.015,.045,.2),dark*.82);
  col+=(hash(gl_FragCoord.xy+fract(time))-.5)/160.;
  gl_FragColor=vec4(col,1.);
}`;

export function mountHeroLight(canvas) {
  const hero = canvas?.closest('.home-hero');
  if(!hero || navigator.connection?.saveData) return;
  const gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'});
  if(!gl) return;
  const compile = (type, source) => {const s = gl.createShader(type);gl.shaderSource(s, source);gl.compileShader(s);return s;};
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = name => gl.getUniformLocation(program, name);
  const u = {size: uniform('size'), time: uniform('time'), pointer: uniform('pointer'), dark: uniform('dark')};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const target = [0, .1], pointer = [0, .1];
  let frame = 0, last = 0, clock = 20, visible = true, lost = false;

  const resize = () => {
    const box = hero.getBoundingClientRect(), scale = Math.min(.6, 900 / Math.max(box.width, 1));
    const w = Math.max(2, Math.round(box.width * scale)), h = Math.max(2, Math.round(box.height * scale));
    if(canvas.width !== w || canvas.height !== h) {canvas.width = w;canvas.height = h;gl.viewport(0, 0, w, h);}
  };
  const draw = () => {
    if(lost) return;
    for(let i = 0; i < 2; i++) pointer[i] += (target[i] - pointer[i]) * .06;
    gl.uniform2f(u.size, canvas.width, canvas.height);gl.uniform1f(u.time, clock);
    gl.uniform2f(u.pointer, pointer[0], pointer[1]);gl.uniform1f(u.dark, document.documentElement.classList.contains('dark-theme') ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const running = () => visible && !document.hidden && !reduce.matches && !lost;
  const tick = now => {
    frame = 0;
    if(!running()) return;
    if(now - last >= 32) {clock += Math.min(.1, (now - last) / 1000);last = now;draw();}
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {if(running()) {if(!frame) {last = performance.now();frame = requestAnimationFrame(tick);}} else if(frame) {cancelAnimationFrame(frame);frame = 0;}};
  canvas.addEventListener('webglcontextlost', () => {lost = true;canvas.classList.remove('is-on');sync();});
  new ResizeObserver(() => {resize();draw();}).observe(hero);
  new IntersectionObserver(([entry]) => {visible = entry.isIntersecting;sync();}).observe(hero);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener?.('change', () => {draw();sync();});
  // The theme button repaints a still frame at once.
  new MutationObserver(draw).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
  if(matchMedia('(hover: hover)').matches) hero.addEventListener('pointermove', event => {
    const box = hero.getBoundingClientRect(), x = (event.clientX - box.left) / box.width - .5, y = (event.clientY - box.top) / box.height - .5;
    target[0] = x * box.width / box.height;target[1] = -y;
    if(!reduce.matches) {hero.style.setProperty('--px', x.toFixed(3));hero.style.setProperty('--py', y.toFixed(3));}
  }, {passive: true});
  resize();draw();canvas.classList.add('is-on');sync();
}
