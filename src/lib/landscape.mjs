import {
  AdditiveBlending,
  NormalBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from "three";

// The back ridge stays attached to the label. Depth adds folds to the
// foreground without changing the sample value at the summit.
const surface = /* glsl */ `
  uniform float phase;
  uniform vec2 tilt;
  float bell(float x) { return exp(-x*x); }
  float terrain(float u, float d) {
    float s = sin(phase), c = cos(phase);
    float x = u + d * (.09*sin(7.*u+3.*d+.5*s) + .066*cos(14.*u-3.*d+.45*s)
                          + .014*sin(27.*u+2.*d+.6*c) + tilt.x*.024);
    float envelope = smoothstep(.12,.67,x);
    float peaks = .236*bell((x-.566)/.043) + .118*bell((x-.638)/.044)
                + .432*bell((x-.764)/.072) + .108*bell((x-.839)/.035)
                + .243*bell((x-.957)/.062) + .09*bell((x-1.07)/.05);
    float distant = .076*bell((x-.29)/.07) + .15*bell((x-.046)/.105) + .095*bell((x-.44)/.071);
    float ridge = .79 - .083*envelope - peaks - distant;
    float wave = .040*sin(41.*u-7.*d+.53*s) + .025*sin(67.*u+5.*d+c)
               + .056*sin(15.*u+8.7*d+s) + .012*cos(105.*u-17.*d+.55*c);
    float depth = sin(3.14159265*d);
    float folds = .084*sin(25.*u+5.*d+.68*s) + .085*sin(15.*u-6.*d+.82*c)
                + .016*sin(53.*u-8.*d+.6*s) + tilt.y*.03;
    return mix(ridge,1.04,d) + (.13+.9*envelope)*(depth*folds+wave*(.22+.78*depth));
  }
  #ifdef DEMO_WEEK
    uniform float levels[7];
    float day(int i) {
      if(i<0 || i>6) return .07;
      return levels[clamp(i,0,6)];
    }
  #endif
  float heightAt(float x,float d) {
    #ifdef DEMO_WEEK
      // Align the back edge with the seven HTML inspection targets.
      // Only the nearer contours drift. The daily measurements stay fixed.
      float offset = d*(.79*sin(12.*x+3.*d+.55*sin(phase))+
                         .51*cos(21.*x-5.*d+.42*cos(phase))+tilt.x*.4);
      float u=7.*x-.5+offset;
      int i=int(floor(u));
      float value=mix(day(i),day(i+1),smoothstep(0.,1.,fract(u)));
      float relief=sin(3.141593*d)*(.069*sin(16.*x-6.*d+phase)+
          .048*cos(27.*x+d*6.+sin(phase))+.022*sin(53.*x+d*12.+cos(phase)));
      return mix(.25+.476*(1.-value),1.02,d)+relief;
    #else
    return terrain(x,d) + (1.-d)*(
      (.27-terrain(.761,0.))*bell((x-.761)/.055) +
      (.47-terrain(.566,0.))*bell((x-.566)/.04) +
      (.49-terrain(.957,0.))*bell((x-.957)/.05));
    #endif
  }
`;

const colours = /* glsl */ `
  uniform bool light;
  vec3 bgColor() { return light ? vec3(1.) : vec3(10.,10.,14.) / 255.; }
  vec3 tone(float t) {
    const vec3 stops[9] = vec3[9](
      vec3(13,12,23),vec3(53,36,103),vec3(128,74,208),vec3(193,65,152),
      vec3(255,68,73),vec3(255,104,36),vec3(255,144,56),vec3(255,205,126),vec3(255,244,210)
    );
    const vec3 pulse[9] = vec3[9](
      vec3(255),vec3(189,204,255),vec3(136,158,255),vec3(85,121,245),
      vec3(78,82,229),vec3(130,65,250),vec3(187,54,227),vec3(241,54,151),vec3(252,80,157)
    );
    float f = clamp(t,0.,1.)*7.999;
    int i = int(f);
    if (light) return mix(pulse[i],pulse[i+1],fract(f))/255.;
    return mix(stops[i],stops[i+1],fract(f))/255.;
  }
  float maskAt(vec2 p) {
    #ifdef DEMO_WEEK
      return (1.-smoothstep(.80,1.,p.y))*smoothstep(0.,.19,p.y);
    #endif
    return (1.-smoothstep(.80,1.,p.y))*(.038+.962*max(smoothstep(.30,.555,p.x),.54*smoothstep(.71,.92,p.y)));
  }
`;

const skyVertex =
  surface +
  /* glsl */ `
  varying vec2 p;
  varying float ridge;
  void main() {
    p = uv;
    ridge = heightAt(uv.x,0.);
    gl_Position = vec4(2.*uv.x-1.,1.-2.*uv.y,.99,1.);
  }
`;

const skyFragment =
  colours +
  /* glsl */ `
  varying vec2 p;
  varying float ridge;
  float bell(float x) { return exp(-x*x); }
  void main() {
    float warm=bell((p.x-.77)/.19)*bell((p.y-.42)/.29);
    float cool=bell((p.x-.58)/.32)*bell((p.y-.6)/.33);
    float glow=.2*bell((p.y-ridge)/.097)+.18*bell((p.y-ridge)/.023);
    vec3 sky=(warm*vec3(27.,12.,9.)+cool*vec3(17.,10.,32.))/255.;
    vec3 color=tone(1.12-ridge);
    vec3 wash=light ? (color-1.)*(glow*.47+.05*warm+.05*cool) : sky+color*glow;
    gl_FragColor=vec4(bgColor()+maskAt(p)*wash,1.);
  }
`;

const mountainVertex =
  surface +
  /* glsl */ `
  varying vec3 point;
  varying float ridge;
  void main() {
    float h=heightAt(uv.x,uv.y);
    point=vec3(uv.x,h,uv.y);
    ridge=heightAt(uv.x,0.);
    gl_Position=vec4(2.*uv.x-1.,1.-2.*h,.9-1.8*uv.y,1.);
  }
`;

const mountainFragment =
  colours +
  /* glsl */ `
  varying vec3 point;
  varying float ridge;
  uniform float phase;
  uniform float density;
  float bell(float x) { return exp(-x*x); }
  void main() {
    float x=point.x, y=point.y, d=point.z;
    // Use screen-space derivatives to keep nearby strokes crisp while
    // gradually merging distant, subpixel contours into a single highlight.
    #ifdef DEMO_WEEK
      float row=d*54.;
    #else
      float row=d*91.;
    #endif
    float spacing=1./max(.001,length(vec2(dFdx(row),dFdy(row))));
    float edge=1.-smoothstep(0.,9.*density,spacing);
    float lum=clamp((1.-y)*1.15+.045-.26*d+.06*cos(d*9.+x*11.)+.05*sin(d*19.+x*24.),0.,1.);
    float width=max(.68,density*.9);
    float dist=abs(fract(row+.5)-.5)*spacing/width;
    float stroke=bell(dist)*min(1.,.52+.44*lum+.17*edge+.085*sin(48.*x+8.*d+.5*cos(phase)));
    vec3 bg=bgColor();
    vec3 base=bg+tone(lum)*(.13+.22*lum+.135*edge);
    vec3 ink=tone(lum+.07+.025*edge)*(stroke+.08*bell(dist/3.));
    float glow=.2*bell((y-ridge)/.097)+.18*bell((y-ridge)/.023);
    vec3 shade = base+ink+tone(1.12-ridge)*glow;
    if(light) shade=mix(bg,tone(lum),clamp(.08+.15*lum+.19*edge+stroke+.4*glow,0.,1.));
    gl_FragColor=vec4(mix(bg,shade,maskAt(point.xy)),1.);
  }
`;

const dustVertex =
  surface +
  colours +
  /* glsl */ `
  uniform float density;
  varying vec4 tint;
  void main(){
    float x=position.x, a=position.z*6.283185;
    // Complete one or two lifetimes per loop so exported videos wrap cleanly.
    float age=fract(position.y+phase*(1.+step(.5,position.z))/6.283185);
    float wave=phase*2.+a+x*14.;
    float lift=age*(.6+.4*age)*(.17+.15*position.z);
    vec2 p=vec2(x+.012*age*sin(wave),heightAt(x,0.)-.004-lift);
    gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,.91,1.);
    gl_PointSize=max(1.,density*(2.+5.*position.z*position.z));
    float fade=smoothstep(0.,.09,age)*(1.-age);
    tint=vec4(tone(.55+.45*position.z),maskAt(p)*(.72+.22*sin(wave*2.))*fade);
  }
`;

const dustFragment = /* glsl */ `
  varying vec4 tint;
  void main() {
    vec2 v=gl_PointCoord-.5;
    gl_FragColor=vec4(tint.rgb,tint.a*exp(-23.*dot(v,v))*.65);
  }
`;

// The build renders the same scene at phase zero for the static fallback.
/** @param {HTMLCanvasElement} canvas @param {number[] | null} week */
export function createLandscape(canvas, week = null) {
  const defines = week ? { DEMO_WEEK: 1 } : {};
  const renderer = new WebGLRenderer({ canvas, powerPreference: "low-power", antialias: true });
  const camera = new OrthographicCamera(-1, 1, 1, -1);
  const scene = new Scene();
  const uniforms = {
    ...(week && { levels: { value: week.map(v => v / Math.max(...week)) } }),
    light: { value: false },
    phase: { value: 0 },
    tilt: { value: new Vector2() },
    density: { value: 1 },
  };
  function sheet(rows, vertexShader, fragmentShader) {
    const mesh = new Mesh(
      new PlaneGeometry(1, 1, 512, rows),
      new ShaderMaterial({ vertexShader, fragmentShader, defines, uniforms, side: DoubleSide }),
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  sheet(1, skyVertex, skyFragment);
  sheet(91, mountainVertex, mountainFragment);

  const dust = new BufferGeometry();
  const points = new Float32Array(3 * 9700);
  let seed = 72;
  for (let i = 0; i < points.length; i++) points[i] = (seed = (seed * 16807) % 2147483647) / 2147483647;
  dust.setAttribute("position", new BufferAttribute(points, 3));
  const particles = new Points(
    dust,
    new ShaderMaterial({
      uniforms,
      vertexShader: dustVertex,
      defines,
      fragmentShader: dustFragment,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  particles.frustumCulled = false;
  scene.add(particles);
  return {
    /** @param {number[]} values */
    setWeek(values) {
      if (uniforms.levels) uniforms.levels.value = values.map(v => v / Math.max(...values));
    },
    setLight(light) {
      uniforms.light.value = light;
      particles.material.blending = light ? NormalBlending : AdditiveBlending;
    },
    resize(maxWidth = 2400) {
      const ratio = Math.min(2, devicePixelRatio, maxWidth / canvas.clientWidth);
      const w = Math.round(canvas.clientWidth * ratio),
        h = Math.round(canvas.clientHeight * ratio);
      renderer.setSize(w, h, false);
      uniforms.density.value = week ? Math.min(1.5, w / 1050) : Math.min(w / 1920, h / 960);
    },
    draw(phase, x = 0, y = 0) {
      uniforms.phase.value = phase;
      uniforms.tilt.value.set(x, y);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const object of scene.children) {
        object.geometry.dispose();
        object.material.dispose();
      }
      renderer.dispose();
    },
  };
}
