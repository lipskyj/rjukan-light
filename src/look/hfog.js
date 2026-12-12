// TEST ONLY, behind ?hfog=1 (2026-12-08, from the "code-made backdrop" idea): height fog in the valley.
// The usual fog is as thick on the slopes as on the valley floor. Here a second fog layer is thick on the floor (y ~ 0, the town in
// winter shade) and thins with height, so the sunlit upper slopes stand clear above a hazy town. Analytic: the density
// a*exp(-b*y) integrated along the ray from the eye to the point (no ray marching: a few lines per pixel).
// Tuning from the address: hfa = density on the floor per unit (10 m), hfh = the height (units) over which it falls to 1/e,
// hfk = how much of the usual distance fog to keep (1 = all).
import * as THREE from 'three';

const q = new URLSearchParams(location.search);
export const HFOG = q.get('hfog') === '1';
if (HFOG) {
  const f = (k, d) => { const v = parseFloat(q.get(k)); return (Number.isFinite(v) ? v : d).toFixed(6); };
  const A = f('hfa', .0022), B = (1 / +f('hfh', 14)).toFixed(6), K = f('hfk', .85);
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWP;\n#endif\n`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogWP = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[3].xyz );\n#endif\n`;
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogWP;');
  C.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - ${K} * fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  {
    vec3 hd = vFogWP - cameraPosition; float hL = length( hd ), dy = hd.y, cy = max( cameraPosition.y, -5.0 );
    float e0 = exp( - ${B} * cy ), e1 = exp( - ${B} * max( vFogWP.y, -5.0 ) );
    float hI = abs( dy ) > 0.01 ? ${A} * hL * ( e0 - e1 ) / ( ${B} * dy ) : ${A} * hL * e0;
    float hF = 1.0 - exp( - max( hI, 0.0 ) );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * vec3( .9, .95, 1.04 ), hF );   // a little cooler: haze in the shade
  }
#endif
`;
}

// TRY-OUT "fog2" (?try=fog2, 2026-12-08): haze that knows sun from shade. The first fog lost a blind A/B because it hazed sun and
// shade alike. Here the air itself is lit or shaded: 6 samples along each view ray; a sample is in sunlight if the line to the low
// January sun clears the south ridge (crest z=125, height 65; noon sun ~10 deg, from +z). Sunlit air glows warm (brighter toward
// the sun), shaded air stays thin and dim blue, so the shade line on the slopes should read stronger, not weaker.
// Tuning: f2a = density per unit at the floor, f2h = height (units) for 1/e, f2k = share of the usual distance fog, f2g = sun glow.
const TRY = (q.get('try') || '').split(',');
if (!HFOG && TRY.includes('fog2')) {
  const f = (k, d) => { const v = parseFloat(q.get(k)); return (Number.isFinite(v) ? v : d).toFixed(6); };
  const A = f('f2a', .0035), B = (1 / +f('f2h', 40)).toFixed(6), K = f('f2k', .7), G = f('f2g', 1.6);
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWP;\n#endif\n`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogWP = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[3].xyz );\n#endif\n`;
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogWP;');
  C.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - ${K} * fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  {
    vec3 ro = cameraPosition, rd = vFogWP - ro; float L = length( rd ); rd /= max( L, 1e-3 );
    const vec3 sunD = vec3( 0.0, 0.1736, 0.9848 ); const float tanE = 0.1763;
    float mu = max( dot( rd, sunD ), 0.0 ), phase = 0.35 + ${G} * pow( mu, 6.0 );
    vec3 sunC = vec3( 1.0, 0.86, 0.68 ) * phase, shC = fogColor * vec3( 0.42, 0.48, 0.62 );
    vec3 inS = vec3( 0.0 ); float T = 1.0, ds = L / 6.0;
    for ( int i = 0; i < 6; i ++ ) {
      vec3 p = ro + rd * ( ( float( i ) + 0.5 ) * ds );
      float a = ${A} * exp( - ${B} * max( p.y, -5.0 ) ) * ds;
      float lit = smoothstep( -4.0, 4.0, p.y + ( 125.0 - p.z ) * tanE - 65.0 );
      float e = exp( - a ); inS += T * ( 1.0 - e ) * mix( shC, sunC, lit ); T *= e;
    }
    gl_FragColor.rgb = gl_FragColor.rgb * T + inS;
  }
#endif
`;
}
