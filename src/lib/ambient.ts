// Full-bleed light behind the later homepage scenes. It uses the hero's contour
// lines and palette: the forecast for Runway, a dial for the simulator, rings for a day of spend, a mirrored pulse for the report,
// characters for the terminal and the week's range for the install finale.
const vertex = `#version 300 es
in vec2 at; void main(){ gl_Position=vec4(at,0.,1.); }`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 size, focus, reach; uniform float time, density; uniform bool light; uniform int kind;
uniform float levels[32], today, finish, goal, count;
out vec4 color;
float bell(float x){ return exp(-x*x); }
vec3 ramp(float t){
  const vec3 dark[9]=vec3[9](vec3(13,12,23),vec3(53,36,103),vec3(128,74,208),vec3(193,65,152),vec3(255,68,73),vec3(255,104,36),vec3(255,144,56),vec3(255,205,126),vec3(255,244,210));
  const vec3 day[9]=vec3[9](vec3(255),vec3(189,204,255),vec3(136,158,255),vec3(85,121,245),vec3(78,82,229),vec3(130,65,250),vec3(187,54,227),vec3(241,54,151),vec3(252,80,157));
  float f=clamp(t,0.,1.)*7.999; int i=int(f);
  return (light?mix(day[i],day[i+1],fract(f)):mix(dark[i],dark[i+1],fract(f)))/255.;
}
vec3 cold(float t){ return light?mix(vec3(.62,.82,.98),vec3(0.,.42,.64),t):mix(vec3(.10,.13,.42),vec3(.42,.95,.95),t); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5); }
float stroke(float row,float width){
  float gap=1./max(.0001,length(vec2(dFdx(row),dFdy(row))));
  float line=bell((abs(fract(row)-.5)*gap)/(width*density));
  return mix(line,.35,1.-smoothstep(1.5*density,4.*density,gap));
}
float near(float h,float at,float w){ float d=abs(h-at); return bell(min(d,24.-d)/w); }
float ridge(float t){
  if(t<=0.) return levels[0]*smoothstep(-.3,0.,t);
  if(t<today){ float f=t/today*(count-1.); int i=int(f); return mix(levels[i],levels[i+1],smoothstep(0.,1.,fract(f))); }
  return mix(levels[int(count)-1],finish,min(1.,(t-today)/(1.-today)));
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  vec4 ink=vec4(0.);
  if(kind==2){
    // Spend so far is solid. The forecast is dotted and heats up over the target.
    float t=(px.x-focus.x)/reach.x, y=(focus.y-px.y)/reach.y;
    float h=ridge(t)+.012, base=-.55;
    bool future=t>today;
    float d=(h-y)/(h-base);
    float swell=sin(3.14159*clamp(d,0.,1.));
    float fold=swell*(.05*sin(t*19.+d*6.+time*.5)+.035*sin(t*37.-d*9.-time*.4)+.05*sin(t*8.-time*.22));
    float line=stroke((d+fold)*44.,.8);
    if(future) line*=.45+.75*smoothstep(.3,.5,abs(fract(px.x/(8.*density))-.5)+.12);
    float heat=clamp(y/goal,0.,1.4);
    float lum=clamp(.17+.52*heat+(future?.17*heat:0.)-.12*d,.1,1.);
    float body=smoothstep(-.004,.004,d)*(1.-smoothstep(.45,1.,d));
    float halo=d<0.?exp((y-h)*-9.):0.;
    ink=vec4(ramp(lum),body*(line*(future?1.:.85)+.10+.2*lum*(1.-d))+halo*(.12+.5*smoothstep(.3,1.1,h/goal)));
    vec2 cell=vec2(floor(px.x/(9.*density)),floor((px.y+time*(16.+18.*hash(vec2(floor(px.x/(9.*density)),1.)))*density)/(9.*density)));
    float seed=hash(cell);
    float spark=step(.955,seed)*(d<0.?1.:0.)*exp((y-h)*-6.5)*smoothstep(.35,1.1,h/goal);
    vec2 q=vec2(fract(px.x/(9.*density)),fract((px.y+time*(16.+18.*hash(vec2(floor(px.x/(9.*density)),1.)))*density)/(9.*density)))-.5;
    ink.a+=spark*exp(-dot(q,q)*30.);
    ink.a*=smoothstep(-.12,.02,t)*(1.-smoothstep(1.02,1.2,t)*.75);
  } else if(kind==3){
    // One wide dial, lit up to the chosen model's score.
    vec2 p=(px-focus)/reach.x;
    float r=length(p), a=clamp((atan(p.x,-p.y)+1.9)/3.8,0.,1.);
    float wob=.012*sin(a*21.+time*.6)+.008*sin(a*43.-time*.8);
    float d=(r+wob-.55)/.45;
    float lit=1.-smoothstep(finish-.004,finish+.004,a);
    float line=stroke(d*22.,.75);
    float ring=smoothstep(0.,.35,d)*smoothstep(1.02,.99,d);
    float lum=.16+.7*a*smoothstep(0.,1.,d);
    float tick=smoothstep(.42,.5,abs(fract(a*90.)-.5))*smoothstep(1.03,1.04,d)*smoothstep(1.10,1.09,d);
    float halo=d>1.?exp(-(d-1.)*6.):0.;
    ink=vec4(ramp(lum),mix(.12,1.,lit)*(ring*(line*.8+.10)+tick*.7+halo*.35*lit));
    ink.a+=lit*exp(-abs(a-finish)*120.)*ring*.8;
  } else if(kind==0){
    // One turn is 24 hours. The lobes sit at the busy hours in the panel's chart.
    vec2 p=(px-focus)/reach.y;
    float r=length(p), a=atan(p.x,-p.y), h=mod(a/6.28318*24.+24.,24.);
    float spend=.55*near(h,4.,1.1)+1.*near(h,10.,1.25)+.6*near(h,12.4,.8)+.85*near(h,15.2,1.3)+.7*near(h,19.6,1.4);
    float drift=.035*sin(3.*a+time*.5)+.022*sin(7.*a-time*.36)+.012*sin(13.*a+time*.7);
    float edge=.62+.42*spend+drift;
    float d=r/edge;
    float fold=.05*sin(5.*a+d*9.-time*.4)*smoothstep(.2,.9,d);
    float line=stroke((d+fold)*34.-time*.25,.8);
    float body=smoothstep(1.02,.985,d)*smoothstep(.25,.95,d);
    float lum=clamp(.18+.72*pow(clamp(d,0.,1.),2.2)*(.55+.6*spend),0.,1.);
    float halo=(d>1.?exp(-(d-1.)*5.5):0.)*(.25+.5*spend);
    ink=vec4(ramp(lum),body*(line*.95+.13+.1*lum)+halo*.6);
    // Embers leave along the busy hours.
    vec2 cell=vec2(floor(a*46.),floor(r*30.-time*1.1));
    float seed=hash(cell); vec2 q=vec2(fract(a*46.),fract(r*30.-time*1.1))-.5;
    float ember=step(.93,seed)*exp(-dot(q,q)*26.)*smoothstep(1.,1.06,d)*exp(-(d-1.)*3.2)*(.25+spend);
    ink=mix(ink,vec4(ramp(.82),ember),step(ink.a,ember));
  } else {
    float x=px.x/size.x*2.-1.;
    float t=time*.45;
    float wave=.34+.16*sin(x*3.1+t)+.14*sin(x*6.7-t*1.3+1.)+.09*sin(x*12.3+t*.8)+.06*sin(x*21.-t);
    float up=reach.x*(.42+.95*wave), down=reach.x*(.36+.8*(.34+.15*sin(x*3.6-t*.9+2.)+.13*sin(x*7.9+t)+.08*sin(x*14.-t*1.2)));
    float y=focus.y-px.y;
    bool above=y>0.;
    float d=abs(y)/(above?up:down);
    float line=stroke(d*22.+.12*sin(x*9.+t+d*5.),.8);
    float body=smoothstep(1.015,.985,d);
    float lum=clamp(.12+.85*d,0.,1.);
    float halo=d>1.?exp(-(d-1.)*7.):0.;
    vec3 hue=above?ramp(.2+.72*lum):cold(lum);
    ink=vec4(hue,body*(line*.9+.1+.16*lum)+halo*.42);
    ink.a+=.5*bell(y/(2.2*density));
    float fine=hash(floor(px/(3.*density))+floor(time*3.));
    ink.a+=step(.9985,fine)*halo*1.6;
  }
  float a=clamp(ink.a,0.,1.)*(light?.8:1.);
  color=vec4(ink.rgb*a,a);
}`;

type Draw = (seconds: number) => void;
type Scene = { draw: Draw; resize: () => void; theme: () => void };

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const isLight = () => document.documentElement.dataset.theme === "light";
function within(el: HTMLElement, stage: HTMLElement) {
  let x = 0, y = 0;
  for (let node: HTMLElement | null = el; node && node !== stage; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight };
}
const shown = (stage: HTMLElement, selector: string) =>
  [...stage.querySelectorAll<HTMLElement>(selector)].find((el) => el.offsetParent)!;

const kinds = ["rings", "pulse", "runway", "dial"];
const anchors = [".shot", ".image", ".plot", ".gauges"];
function field(canvas: HTMLCanvasElement, stage: HTMLElement, kind: number): Scene {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) throw new Error("WebGL is unavailable");
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed");
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const time = uniform("time"), light = uniform("light");
  gl.uniform1i(uniform("kind"), kind);
  const forecast = stage.querySelector<HTMLElement>(".forecast");
  const share = (name: string) => parseFloat(forecast!.style.getPropertyValue(name)) / 100;
  if (forecast) {
    const levels: number[] = JSON.parse(forecast.dataset.levels!);
    gl.uniform1fv(uniform("levels"), new Float32Array(levels));
    gl.uniform1f(uniform("count"), levels.length);
    gl.uniform1f(uniform("today"), share("--today"));
    gl.uniform1f(uniform("goal"), share("--goal"));
  }
  // The dial follows the selected gauge; the forecast follows the slider.
  const target = () => forecast ? share("--end")
    : kind === 3 ? parseFloat(stage.querySelector("[aria-pressed=true] .arc")!.getAttribute("stroke-dasharray")!) / 100 : 0;
  const finish = uniform("finish");
  let level = target();
  const theme = () => gl.uniform1i(light, isLight() ? 1 : 0);
  return {
    theme,
    resize() {
      const ratio = Math.min(1.5, devicePixelRatio);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const box = within(shown(stage, anchors[kind]), stage);
      gl.uniform2f(uniform("size"), canvas.width, canvas.height);
      let focus = [box.x, box.y], reach = [box.h * 0.72, box.h * 0.86];
      if (kind === 2) { focus = [box.x - box.w / 2, box.y + box.h / 2]; reach = [box.w, box.h]; }
      if (kind === 3) { reach = [box.w * 0.62, 0]; focus = [box.x, box.y + box.w * 0.44]; }
      gl.uniform2f(uniform("focus"), focus[0] * ratio, focus[1] * ratio);
      gl.uniform2f(uniform("reach"), reach[0] * ratio, reach[1] * ratio);
      gl.uniform1f(uniform("density"), ratio);
      theme();
    },
    draw(seconds) {
      level = reduced.matches ? target() : level + (target() - level) * 0.16;
      gl.uniform1f(finish, level);
      gl.uniform1f(time, seconds + 4);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// The hero's range, set in type. It redraws at a terminal's pace.
function characters(canvas: HTMLCanvasElement): Scene {
  const c = canvas.getContext("2d")!;
  const glyphs = " .·:-=+*o%#@";
  const tones = ["#3a2a78", "#6a43bd", "#a34bb4", "#d9467c", "#ff5a49", "#ff7a34", "#ff9d45", "#ffc978", "#fff0cd"];
  const bell = (x: number) => Math.exp(-x * x);
  let cols = 0, rows = 0, w = 0, h = 0, last = -1, reach = 0;
  return {
    theme() {},
    resize() {
      const ratio = Math.min(2, devicePixelRatio);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      c.scale(ratio, ratio);
      w = canvas.clientWidth < 700 ? 9 : 12;
      h = w * 1.6;
      cols = Math.ceil(canvas.clientWidth / w);
      rows = Math.ceil(canvas.clientHeight / h);
      c.font = `500 ${w * 1.45}px "JetBrains Mono", monospace`;
      c.textBaseline = "top";
      // Beside the text the range stays low; stacked, it can climb.
      reach = canvas.clientWidth > canvas.clientHeight ? 0.34 : 0.55;
      last = -1;
    },
    draw(seconds) {
      const step = Math.floor(seconds * 12);
      if (step === last) return;
      last = step;
      const t = step / 12;
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (let col = 0; col < cols; col++) {
        const x = col / cols;
        const sway = 0.012 * Math.sin(t * 0.5 + x * 9);
        const peak = 0.2 + 0.24 * bell((x - 0.1 + sway) / 0.09) + 0.4 * bell((x - 0.31 - sway) / 0.085) + 0.22 * bell((x - 0.5) / 0.07)
          + 0.62 * bell((x - 0.74 + sway) / 0.1) + 0.36 * bell((x - 0.95) / 0.07) + 0.025 * Math.sin(x * 60 + t);
        const top = rows * (1 - peak * reach);
        for (let row = Math.max(0, Math.floor(top)); row < rows; row++) {
          const depth = (row - top) / (rows - top);
          const ripple = Math.sin(row * 1.25 - Math.sin(x * 22 + t * 0.7) * 2.6 + x * 14 - t * 0.9);
          const lit = Math.max(0, 1 - depth * 1.15) * (0.55 + 0.45 * ripple) + (row - top < 1.2 ? 0.55 : 0);
          const glyph = glyphs[Math.min(glyphs.length - 1, Math.floor(lit * glyphs.length))];
          if (!glyph || glyph === " ") continue;
          const height = 1 - row / rows;
          c.globalAlpha = Math.min(1, 0.25 + lit * 0.75);
          c.fillStyle = tones[Math.max(0, Math.min(8, Math.floor((height * 1.25 + (row - top < 1.2 ? 0.2 : 0)) * 9)))];
          c.fillText(glyph, col * w, row * h);
        }
      }
      c.globalAlpha = 1;
    },
  };
}

async function range(canvas: HTMLCanvasElement): Promise<Scene> {
  const { createLandscape } = await import("./landscape.mjs");
  const scene = createLandscape(canvas, [0.42, 0.66, 0.5, 0.78, 0.56, 1, 0.62]);
  return {
    theme: () => scene.setLight(isLight()),
    resize: () => scene.resize(2000),
    draw: (seconds) => scene.draw(seconds * 0.5),
  };
}

async function start(canvas: HTMLCanvasElement) {
  const stage = canvas.closest<HTMLElement>(".stage")!, section = stage.parentElement!;
  let scene: Scene;
  try {
    await document.fonts.ready;
    const kind = canvas.dataset.ambient;
    scene = kind === "range" ? await range(canvas) : kind === "type" ? characters(canvas) : field(canvas, stage, kinds.indexOf(kind!));
  } catch {
    canvas.remove();
    return;
  }
  canvas.dataset.ready = "";
  let frame = 0, clock = 0, previous = 0, visible = false;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - previous < 1000 / 40) return;
    clock += Math.min(60, now - previous) / 1000;
    previous = now;
    scene.draw(clock);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    if (visible && !reduced.matches && !document.hidden && section.dataset.live !== "false") frame = requestAnimationFrame(tick);
  };
  const fit = () => {
    if (!canvas.clientWidth) return;
    scene.resize();
    scene.theme();
    scene.draw(clock);
  };
  new ResizeObserver(fit).observe(canvas);
  new ResizeObserver(fit).observe(stage.querySelector(".wrap")!);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(stage);
  new MutationObserver(update).observe(section, { attributeFilter: ["data-live"] });
  new MutationObserver(fit).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  // Controls still redraw the still image when motion is reduced.
  for (const type of ["input", "click"]) stage.addEventListener(type, () => { if (reduced.matches) requestAnimationFrame(() => scene.draw(clock)); });
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", update);
  fit();
}

// Wait until each scene is a screen or so away before creating its canvas.
for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-ambient]")) {
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    void start(canvas);
  }, { rootMargin: "200% 0px" });
  watch.observe(canvas.closest(".scene")!);
}
