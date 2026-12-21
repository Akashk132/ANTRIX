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

export const reliefNormal = /* glsl */ `
  vec3 applyRelief(vec3 position, vec3 normal, float height) {
    vec3 alongX = dFdx(position);
    vec3 alongY = dFdy(position);
    vec3 tangentX = cross(alongY,normal);
    vec3 tangentY = cross(normal,alongX);
    float facing = dot(alongX,tangentX);
    vec3 gradient = sign(facing)*(dFdx(height)*tangentX + dFdy(height)*tangentY);
    return normalize(max(abs(facing),1e-8)*normal-gradient);
  }
`;

export const planetFragment = /* glsl */ `
  ${noise}
  ${reliefNormal}
  uniform float uSeed;
  uniform float uTime;
  uniform float uCloudYaw;
  uniform sampler2D uSurface;
  uniform sampler2D uCloudMap;
  uniform vec3 uColor;
  uniform vec3 uLight;
  uniform vec3 uRingPlane;
  uniform float uPlanetRadius;
  uniform float uHasRing;
  #if PLANET_COMPANION == 1
    uniform vec3 uCompanionOffset;
    uniform float uCompanionRadius;
  #endif
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vCenter;
  varying vec2 vUv;

  #if PLANET_SURFACE == 0
  vec2 cloudCoordinates(vec3 direction) {
    float c = cos(uCloudYaw), s = sin(uCloudYaw);
    vec3 local = vec3(c*direction.x-s*direction.z, direction.y, s*direction.x+c*direction.z);
    return vec2(atan(local.z,-local.x)*.159154943, .5 + asin(clamp(local.y,-1.0,1.0))*.318309886);
  }
  #endif

  void main() {
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(cameraPosition - vWorld);
    vec3 light = normalize(uLight);
    vec3 p = normalize(vLocal);
    float horizon = dot(n,light);
    float relief = 0.0;
    float water = 0.0;
    float polish = .018;
    vec3 terrain;
    float shade = 1.0;

    #if PLANET_SURFACE == 0
      vec3 albedo = texture2D(uSurface,vUv).rgb;
      water = smoothstep(.011,.067,albedo.b-max(albedo.r,albedo.g*.89));
      terrain = mix(albedo*vec3(.97,.95,.94), albedo*vec3(.49,.81,1.06), water*.63);
      float surfaceLuma = dot(albedo,vec3(.2126,.7152,.0722));
      relief = (1.0-water)*surfaceLuma*.0018;
      vec3 clay = normalize(n+light*(.008/max(.16,horizon+.19)));
      float shadow = textureGrad(uCloudMap,cloudCoordinates(clay),dFdx(vUv),dFdy(vUv)).r;
      shade = 1.0-.43*smoothstep(.24,.87,shadow)*smoothstep(-.05,.28,horizon);
      polish = .32;
    #elif PLANET_SURFACE == 1
      vec4 moon = texture2D(uSurface,vUv);
      terrain = moon.rgb*vec3(1.16,1.10,1.03);
      relief = moon.a*.017;
    #else
      vec3 q = p + vec3(uSeed*.18,uSeed*.37,uSeed*.53);
      float continents = fbm(q*4.4);
      float distortion = field(q*8.8);
      float rock = field(q*25.0+distortion*1.23);
      float grain = field(q*109.0+rock*.8);
      float mountain = pow(1.0-abs(rock*2.0-1.0),6.0);
      vec3 basalt = mix(vec3(.078,.055,.044),uColor*.17,.62);
      vec3 stone = mix(vec3(.36,.27,.21),uColor*.77,.56);

      #if PLANET_SURFACE == 2
        float coast = continents + (rock-.5)*.18;
        float land = smoothstep(.44,.56,coast);
        water = 1.0-land;
        vec3 depths = mix(vec3(.009,.028,.069),uColor*.19,.26);
        vec3 shallows = mix(vec3(.021,.18,.23),uColor*.31,.26);
        vec3 seawater = mix(depths,shallows,smoothstep(.34,.51,coast));
        vec3 highlands = mix(vec3(.10,.19,.12),stone,smoothstep(.48,.78,continents));
        terrain = mix(seawater,highlands*(.70+rock*.47+grain*.16),land);
        float ice = smoothstep(.78,.99,abs(p.y)+(continents-.5)*.34);
        terrain = mix(terrain,vec3(.65,.76,.86)*( .75+grain*.25 ),ice);
        water *= 1.0-ice;
        relief = smoothstep(.46,.72,continents)*.008 + land*rock*.0016;
        vec3 wind = vec3(uTime*.031,.14,uTime*-.018);
        float cloudFlow = field(q*5.6+wind);
        float cirrus = field(q*vec3(15.0,9.0,15.0)+cloudFlow*2.8+wind*2.0);
        float cloudCover = smoothstep(.60,.86,cirrus*.64+cloudFlow*.36)*.62;
        terrain = mix(terrain,vec3(.70,.79,.88),cloudCover);
        water *= 1.0-cloudCover;
        polish = .21;
      #elif PLANET_SURFACE == 3
        float frost = smoothstep(.26,.73,continents+rock*.21);
        float cracks = smoothstep(.76,.97,mountain)*smoothstep(.16,.7,frost);
        vec3 ice = mix(vec3(.28,.48,.59),uColor*.93,.32);
        vec3 deep = mix(vec3(.028,.064,.083),uColor*.20,.34);
        terrain = mix(deep,ice*(.68+continents*.53+grain*.11),frost);
        terrain = mix(terrain,deep*.58,cracks*.76);
        float split = abs(fract((rock+distortion*.15)*3.1+continents*.56)-.5);
        float vein = 1.0-smoothstep(.013,.048+fwidth(split),split);
        terrain += vec3(.13,.37,.52)*vein*frost*.21;
        relief = frost*.007+rock*.0018-cracks*.0014;
        polish = .075;
      #elif PLANET_SURFACE == 4
        float deposit = smoothstep(.28,.69,continents+rock*.16);
        float strata = sin((continents+rock*.077+p.y*.045)*99.0)*.5+.5;
        vec3 ochre = mix(vec3(.47,.19,.071),uColor*.83,.42);
        vec3 sand = mix(vec3(.57,.37,.19),uColor*.81,.34);
        terrain = mix(basalt,ochre,deposit);
        terrain = mix(terrain,sand,smoothstep(.46,.71,continents)*.65);
        terrain *= .66+strata*.25+grain*.17;
        float dunePhase = p.x*191.0+p.z*84.0+distortion*19.0+continents*23.0;
        float dunes = sin(dunePhase)*(1.0-smoothstep(.36,2.8,fwidth(dunePhase)));
        terrain *= 1.0+dunes*deposit*.09;
        relief = continents*.016+rock*.002+strata*.0005;
      #elif PLANET_SURFACE == 5
        float longitude = atan(p.z,p.x);
        float latitude = p.y+(continents-.5)*.088+(distortion-.5)*.028;
        latitude += sin(longitude*4.0+uTime*.19+latitude*21.0)*.009;
        float meridian = longitude-.83-uTime*.013;
        vec2 storm = vec2(sin(meridian)*4.2,(p.y+.24)*11.0);
        float whirl = exp(-dot(storm,storm))*smoothstep(.2,.8,cos(meridian));
        latitude += whirl*sin(atan(storm.y,storm.x)*2.0-uTime*.52)*.042;
        float bands = sin(latitude*35.0+rock*.58)*.5+.5;
        float wisps = sin(latitude*132.0+rock*2.5+grain*.7)*.5+.5;
        vec3 deep = mix(vec3(.046,.095,.15),uColor*.28,.62);
        vec3 haze = mix(vec3(.58,.53,.40),uColor*.95,.75);
        terrain = mix(deep,haze,smoothstep(.09,.90,bands)*.73+wisps*.18+continents*.06);
        float stormRings = .55+.45*cos(length(storm)*15.0+atan(storm.y,storm.x)-uTime*.32);
        vec3 stormTint = mix(haze,vec3(.60,.24,.13),.58);
        terrain = mix(terrain,stormTint*(.68+stormRings*.46),whirl*.88);
        float latitudeJet = longitude+1.62+uTime*.022;
        vec2 eddy = vec2(sin(latitudeJet)*6.0,(p.y-.36)*16.0);
        float oval = exp(-dot(eddy,eddy))*smoothstep(.48,.81,cos(latitudeJet));
        terrain = mix(terrain,haze*1.13,oval*.52);
      #else
        float fractures = smoothstep(.75,.98,mountain);
        terrain = mix(basalt,stone,smoothstep(.21,.73,continents+rock*.24));
        terrain *= .62+rock*.35+grain*.19;
        terrain = mix(terrain,basalt*.50,fractures*.70);
        relief = continents*.016+rock*.003-fractures*.0018;
      #endif
    #endif

    #if PLANET_SURFACE < 2
      vec3 surfaceNormal = applyRelief(vWorld,n,relief*uPlanetRadius);
    #elif PLANET_SURFACE != 5
      float reliefWeight = .72*smoothstep(.05,.42,dot(n,eye));
      vec3 reliefDirection = applyRelief(vWorld,n,relief*uPlanetRadius);
      vec3 surfaceNormal = normalize(mix(n,reliefDirection,reliefWeight));
    #else
      vec3 surfaceNormal = n;
    #endif
    #if PLANET_COMPANION == 1
      vec3 toMoon = vCenter+uCompanionOffset-vWorld;
      float depth = dot(toMoon,light);
      float nearAxis = length(toMoon-light*depth);
      float blur = .08+max(0.0,depth)*.032;
      float shadow = 1.0-smoothstep(max(0.0,uCompanionRadius-blur),uCompanionRadius+blur,nearAxis);
      shade *= 1.0-shadow*smoothstep(0.0,uCompanionRadius,depth)*.86;
    #endif
    float incidence = max(0.0,dot(surfaceNormal,light));
    float day = smoothstep(-.11,.16,horizon);
    float diffuse = incidence*day*1.62*shade;
    if (uHasRing > .5) {
      vec3 local = vWorld-vCenter;
      float angle = dot(light,uRingPlane);
      if (abs(angle) > .02) {
        float height = -dot(local,uRingPlane)/angle;
        float crossing = length(local + light*height)/uPlanetRadius;
        float shadow = step(0.0,height)*smoothstep(1.34,1.50,crossing)*(1.0-smoothstep(2.20,2.35,crossing));
        diffuse *= 1.0-shadow*.74;
      }
    }
    float halfway = max(0.0,dot(surfaceNormal,normalize(light+eye)));
    float reflection = pow(halfway,mix(24.0,78.0,water))*polish*day*shade*(.13+water*.87)*incidence;
    #if PLANET_SURFACE == 1
      float lunarFalloff = incidence/max(.10,incidence+max(.0,dot(surfaceNormal,eye)));
      diffuse = 1.12*mix(incidence,lunarFalloff,.54)*day;
    #endif
    float rim = pow(1.0-max(0.0,dot(n,eye)),3.6);
    vec3 color = terrain*(.032+diffuse) + vec3(.76,.88,1.0)*reflection;
    #if PLANET_SURFACE != 1
      color += uColor*rim*(.015+day*.10);
    #endif
    gl_FragColor = vec4(color,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const cloudFragment = /* glsl */ `
  ${reliefNormal}
  uniform sampler2D uCloudMap;
  uniform vec3 uLight;
  uniform float uRadius;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    float density = texture2D(uCloudMap,vUv).r;
    float coverage = smoothstep(.085,.94,density);
    vec3 normal = normalize(vNormal);
    vec3 billow = applyRelief(vWorld,normal,density*uRadius*.004);
    vec3 eye = normalize(cameraPosition-vWorld);
    vec3 light = normalize(uLight);
    float sunlight = smoothstep(-.16,.22,dot(normal,light));
    float diffuse = max(0.0,dot(billow,light));
    float forward = pow(max(0.0,dot(-light,eye)),7.0);
    vec3 color = vec3(.53,.63,.80)*.25 + vec3(.91,.95,1.0)*sunlight*(.36+.95*diffuse);
    color += vec3(.55,.57,.54)*forward*sunlight*.31;
    gl_FragColor = vec4(color,coverage*(.19+sunlight*.79));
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
    float latitude = dot(n,normalize(uLight));
    float sunlight = smoothstep(-.29,.52,latitude);
    float inside = smoothstep(.06,.29,uRadius-length(cameraPosition-(vWorld-n*uRadius)));
    float fringe = pow(tangent,6.0);
    float amber = (1.0-smoothstep(.07,.36,abs(latitude+.045)))*fringe*.19;
    vec3 color = mix(uColor*.76,vec3(.45,.70,1.0),fringe*sunlight*.37);
    color += amber*vec3(.88,.33,.09);
    float glow = fringe*(.062+sunlight*.52) + inside*.061;
    gl_FragColor = vec4(color*(1.0+sunlight*.67),glow);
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
    float pixel = fwidth(r);
    float grooves = sin(r*211.0)*.23*(1.0-smoothstep(.0005,.008,pixel));
    float dust = field(vec3(r*53.0,cos(angle+uTime*.035)*2.9,sin(angle+uTime*.035)*2.9));
    float lines = .32 + grooves + .51*dust;
    float gaps = (1.0-smoothstep(.007,.016+pixel,abs(r-.77))*.94)
      * (1.0-smoothstep(.004,.012+pixel,abs(r-.89))*.59);
    float belt = smoothstep(.58,.66,r)*(1.0-smoothstep(.955,1.0,r));
    vec3 radial = vWorld-vCenter;
    vec3 light = normalize(uLight);
    float nearest = -dot(radial,light);
    float umbra = step(0.0,nearest)*(1.0-smoothstep(uPlanetRadius*.85,uPlanetRadius*1.13,length(radial+light*nearest)));
    vec3 rock = mix(vec3(.37,.26,.18),vec3(.68,.60,.48),dust);
    vec3 ice = mix(rock,uColor*.71,.30);
    float flare = pow(max(0.0,dot(normalize(cameraPosition-vWorld),-light)),4.0);
    gl_FragColor = vec4(ice*(.66+.51*lines+.25*flare), belt*gaps*lines*(.87-umbra*.74));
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
