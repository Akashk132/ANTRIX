export const noise = /* glsl */ `
  float hash(float n) {
    n = fract(n * .1031);
    n *= n + 33.33;
    n *= n + n;
    return fract(n);
  }
  float field(vec3 point) {
    vec3 base = floor(point);
    vec3 f = fract(point);
    f = f*f*(3.0-2.0*f);
    float n = dot(base, vec3(1.0, 57.0, 113.0));
    return mix(mix(mix(hash(n), hash(n+1.0), f.x), mix(hash(n+57.0), hash(n+58.0), f.x), f.y),
      mix(mix(hash(n+113.0), hash(n+114.0), f.x), mix(hash(n+170.0), hash(n+171.0), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    return .52*field(p) + .26*field(p*2.07+13.0) + .13*field(p*4.23+23.0) + .07*field(p*8.87);
  }
`;

export const surfaceVertex = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vCenter;
  varying vec2 vUv;
  void main() {
    vLocal = normalize(position);
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vCenter = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

export const planetFragment = /* glsl */ `
  ${noise}
  uniform float uTime;
  uniform float uSeed;
  uniform float uGas;
  uniform float uEarth;
  uniform sampler2D uSurface;
  uniform vec3 uColor;
  uniform vec3 uLight;
  uniform vec3 uRingPlane;
  uniform float uPlanetRadius;
  uniform float uHasRing;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vCenter;
  varying vec2 vUv;

  void main() {
    vec3 p = normalize(vLocal);
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(cameraPosition - vWorld);
    vec3 light = normalize(uLight);
    float day = dot(n, light);
    float sun = smoothstep(-.18, .97, day);
    vec3 texturePoint = p * 5.3 + uSeed;
    float broad = fbm(texturePoint);
    float detail = fbm(texturePoint*3.8 + broad*1.9);
    float ridges = pow(1.0 - abs(2.0*detail - 1.0), 6.0);
    float bands = sin(p.y*47.0 + broad*12.0 + detail*3.5) * .5 + .5;
    float land = smoothstep(.30, .69, broad + (detail-.5)*.48);
    vec3 dark = uColor * (.09 + ridges*.15);
    vec3 terrain = mix(dark, uColor*(.44+detail*.8), land);
    terrain += uColor * smoothstep(.72, .96, ridges)*.17*land;
    if (uGas > .5) terrain = mix(uColor*.15, uColor*(.65 + broad*.5), bands*.7 + detail*.2);
    float specular = 0.0;
    if (uEarth > .5) {
      vec3 mapColor = texture2D(uSurface, vUv).rgb;
      float ocean = smoothstep(.015, .09, mapColor.b - mapColor.r);
      terrain = mix(mapColor * vec3(.71,.85,1.07), vec3(.011,.055,.17) * (.7+detail*.56), ocean*.52);
      terrain = terrain*(.84+detail*.35) + vec3(.012,.02,.04);
      specular = pow(max(0.0, dot(reflect(-light, n), eye)), 22.0)*ocean*.29*sun;
      float cloudShadow = smoothstep(.55,.68,fbm(p*8.0+vec3(uTime*.019,0.0,1.3)));
      terrain *= 1.0 - cloudShadow*.20*sun;
    }
    float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.2);
    if (uHasRing > .5) {
      vec3 local = vWorld-vCenter;
      float angle = dot(light,uRingPlane);
      if (abs(angle) > .02) {
        float height = -dot(local,uRingPlane)/angle;
        float crossing = length(local + light*height)/uPlanetRadius;
        float shadow = step(0.0,height)*smoothstep(1.33,1.53,crossing)*(1.0-smoothstep(2.18,2.37,crossing));
        sun *= 1.0-shadow*.73;
      }
    }
    vec3 color = terrain * (.035 + sun * 1.64) + specular * vec3(.63,.78,1.0);
    color += uColor * rim * (.045 + sun*.20);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const cloudFragment = /* glsl */ `
  ${noise}
  uniform float uTime;
  uniform vec3 uLight;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec3 p = normalize(vLocal);
    vec3 drift = vec3(uTime*.021, uTime*.009, 0.0);
    vec3 warp = vec3(fbm(p*3.5+1.1), fbm(p*3.3+13.4), fbm(p*4.2+7.3));
    float weather = fbm(p*7.6 + warp*2.1 + drift);
    float wisps = fbm(p*43.0 + warp*9.0 + drift*1.4);
    float coverage = smoothstep(.455,.69, weather*.87 + wisps*.20);
    float solar = smoothstep(-.18, .54, dot(normalize(vNormal), normalize(uLight)));
    float rim = pow(1.0 - max(0.0, dot(normalize(cameraPosition-vWorld), normalize(vNormal))), 3.0);
    gl_FragColor = vec4(vec3(.52,.67,.91) * (.12 + solar*1.44),
      coverage*(.68 + rim*.20)*(.21+solar*.79));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const atmosphereFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLight;
  uniform float uRadius;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 eye = normalize(cameraPosition-vWorld);
    vec3 n = normalize(vNormal);
    float tangent = 1.0-abs(dot(n,eye));
    float sunlight = smoothstep(-.37,.69,dot(n,normalize(uLight)));
    float inside = smoothstep(.06,.29,uRadius-length(cameraPosition-(vWorld-n*uRadius)));
    float glow = pow(tangent, 4.9) * (.095+sunlight*.63) + inside*.085;
    gl_FragColor = vec4(uColor * (1.1 + sunlight*.85), glow);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const ringFragment = /* glsl */ `
  ${noise}
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uLight;
  uniform float uPlanetRadius;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vCenter;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0-1.0;
    float r = length(p);
    float angle = atan(p.y,p.x);
    float lines = .51 + .29*sin(r*355.0) + .16*sin(r*633.0);
    float gaps = (1.0-smoothstep(.007,.016,abs(r-.77))*.9)
      * (1.0-smoothstep(.004,.012,abs(r-.89))*.56);
    float belt = smoothstep(.57,.69,r)*(1.0-smoothstep(.94,1.0,r));
    float dust = .55 + .45*field(vec3(r*50.0, cos(angle+uTime*.07)*3.7, sin(angle+uTime*.07)*3.7));
    vec3 radial = vWorld-vCenter;
    vec3 light = normalize(uLight);
    float nearest = -dot(radial,light);
    float umbra = step(0.0,nearest)*(1.0-smoothstep(uPlanetRadius*.85,uPlanetRadius*1.13,length(radial+light*nearest)));
    gl_FragColor = vec4(uColor*(.43+lines*.97), belt*gaps*lines*dust*(.88-umbra*.74));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const nebulaFragment = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uDensity;
  uniform vec3 uCenter;
  uniform vec3 uExtent;
  uniform float uTime;
  uniform float uHue;
  uniform float uVisibility;
  varying vec3 vWorld;
  out vec4 nebulaColor;
  #define gl_FragColor nebulaColor
  void main() {
    vec3 origin = (cameraPosition-uCenter)/uExtent;
    vec3 ray = normalize(vWorld-cameraPosition)/uExtent;
    vec3 reciprocal = 1.0/(ray + .00001);
    vec3 a = (-1.0-origin)*reciprocal;
    vec3 b = (1.0-origin)*reciprocal;
    vec3 lo = min(a,b), hi = max(a,b);
    float nearHit = max(0.0, max(lo.x,max(lo.y,lo.z)));
    float farHit = min(hi.x,min(hi.y,hi.z));
    if (farHit <= nearHit) discard;
    float march = (farHit-nearHit)/float(NEBULA_STEPS);
    float jitter = fract(dot(gl_FragCoord.xy,vec2(.7137,.5893)));
    float dist = nearHit + march*(.23 + .54*jitter);
    vec4 total = vec4(0.0);
    for (int i=0; i<NEBULA_STEPS; i++) {
      vec3 p = origin + ray*dist;
      float shell = pow(clamp(1.0-dot(p,p)*.96,0.0,1.0), 1.4);
      vec3 drift = vec3(uTime*.009, uTime*.005, -uTime*.006);
      vec3 samplePoint = p*vec3(.43,.32,.47)+vec3(.51,.46,.49)+drift;
      vec2 cloud = texture(uDensity,samplePoint).rg;
      float filament = 1.0-abs(2.0*cloud.r-1.0);
      float band = exp(-abs(p.y + .32*sin(p.z*4.2+p.x*3.1)) * 3.0);
      float density = smoothstep(.35,.78,cloud.r) * shell * (.13+band*.85);
      vec3 cold = mix(vec3(.04,.14,1.0),vec3(.015,.48,.69),uHue);
      vec3 warm = mix(vec3(.93,.09,.55),vec3(.32,.44,1.0),uHue);
      vec3 tint = mix(cold,warm,smoothstep(.25,.76,cloud.g));
      tint *= .28 + pow(filament, 6.0) * .91;
      float a = min(.46, density*march*.053) * uVisibility;
      total.rgb += (1.0-total.a) * a * tint;
      total.a += (1.0-total.a)*a;
      dist += march;
    }
    gl_FragColor = vec4(total.rgb/max(total.a,.001),total.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
