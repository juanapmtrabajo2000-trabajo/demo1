import * as T from "three";
export function magma(tex, clock, fall) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { field: { value: tex }, time: clock, fall: { value: fall } },
    vertexShader: `varying vec3 pos; varying vec2 coord;void main(){coord=uv;vec4 p=modelMatrix*vec4(position,1.);pos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform float time;uniform sampler2D field;uniform bool fall;varying vec3 pos;varying vec2 coord;
 void main(){
 vec2 uv=pos.xz*.08;
 if(fall)uv=vec2(coord.x*.78,pos.y*.077+time*.55);
 vec2 w=texture2D(field,uv*.5-time*.025).rg;
 uv+=w*(fall?.12:.49);
 float n=texture2D(field,uv+time*.041).r*.69+texture2D(field,uv*3.4-time*.05).r*.31;
 float v=smoothstep(.36,.705,n+(fall?.074:-.118));
 vec3 c=mix(vec3(.085,.006,.003),vec3(2.,.054,.002),smoothstep(.05,.4,v));
 c+=vec3(3.,.53,.005)*smoothstep(.35,.68,v)+vec3(2.,1.55,.18)*smoothstep(.68,1.,v);
 if(!fall)c*=mix(1.,.075,smoothstep(8.,31.,-pos.z));if(fall)c*=.65+.35*sin(coord.x*37.+w.x*7.);
 gl_FragColor=vec4(c,1.);}`,
  });
}
