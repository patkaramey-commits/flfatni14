#version 300 es
precision highp float;
in vec2 uv;
uniform float time;
out vec4 color;

float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
void main() {
    float y = uv.y;
    float x = (uv.x-.5)*1.75;
    float drift = noise(vec2(time*1.75, y*3.-time*3.6))-.5;
    x += y*(.32*drift + .054*sin(y*9.-time*5.));
    vec2 flow = vec2(x*6., y*7.-time*6.);
    float turbulent = .62*noise(flow)+.27*noise(2.1*flow)+.11*noise(4.3*flow);
    float h = y / (.84 + .06*sin(time*8.) + .09*drift);
    float radius = max(.0,1.-h)*(.095+.138*smoothstep(.0,.17,y));
    float edge = abs(x) - radius - (turbulent-.51)*(.055+.21*y);
    float fire = (1.-smoothstep(-.02,.034,edge))*(1.-smoothstep(.78,1.,h));
    float fuel = (1.-smoothstep(-.135,.015,edge))*(1.-smoothstep(.31,.84,h));
    float blue = (1.-smoothstep(.04,.22,y))*(1.-smoothstep(.018,.113,abs(x)));
    vec3 flame = mix(vec3(1.,.35,.024),vec3(1.,.75,.21),smoothstep(.0,.72,h)+.27*turbulent);
    flame = mix(flame,vec3(1.,.96,.73),fuel);
    flame = mix(flame,vec3(.29,.64,1.),blue);
    float halo = exp(-9.*abs(x)-3.3*y)*.74;
    float alpha = clamp(fire+halo,0.,1.)*smoothstep(0.,.048,y)*(1.-smoothstep(.88,1.,y));
    color = vec4(mix(vec3(1.,.37,.03),flame,fire)*alpha,alpha);
}