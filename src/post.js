import * as T from "three";
// Composición HDR en 3 pasos: escena, umbral y difusión, color y enfoque por profundidad.
export function compositor(r, scene, cam, clock) {
  let hdr = r.extensions.has("EXT_color_buffer_float");
  const rt = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const bright = new T.WebGLRenderTarget(1, 1, {
    type: rt.texture.type,
    depthBuffer: false,
  });
  let ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uni = {
    pic: { value: rt.texture },
    depth: { value: rt.depthTexture },
    glare: { value: bright.texture },
    time: clock,
    pixel: { value: new T.Vector2() },
    hurt: { value: 0 },
    warp: { value: new T.Vector3() },
  };
  function quad(fragment) {
    return new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: uni,
        depthTest: false,
        depthWrite: false,
        vertexShader:
          "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:
          `varying vec2 u; uniform sampler2D pic,depth,glare;uniform vec2 pixel;uniform vec3 warp;uniform float hurt,time;
  ` + fragment,
      }),
    );
  }
  const cut = quad(`void main(){vec3 b=vec3(0.);for(int i=-3;i<=3;i++){
 vec3 v=texture2D(pic,u+vec2(float(i)*.005,0.)).rgb;
 b+=max(v-.57,0.)*(4.-abs(float(i)))/16.;}gl_FragColor=vec4(b,1.);}`);
  const finish =
    quad(`vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
 float z=texture2D(depth,u).r;
 float dist=10./(100.-z*99.9);
 vec2 p=u;vec2 q=u-warp.xy;
 p+=q*sin(length(q)*95.-time*18.)*warp.z*.032*exp(-length(q)*12.);
 p.x+=sin(u.y*118.+time*5.+sin(u.x*107.))*.0014*smoothstep(26.,35.,dist);
 vec3 c=texture2D(pic,p).rgb,b=vec3(0.);
 float blur=smoothstep(28.,38.,dist)+1.-smoothstep(12.,16.,dist);
 float occ=0.;
 for(int i=0;i<10;i++){
 float a=float(i)*2.39996;vec2 d=vec2(cos(a),sin(a))*sqrt(float(i)+1.)*pixel;
 float z2=texture2D(depth,u+d*4.).r;
 float diff=dist-10./(100.-z2*99.9);
 occ+=smoothstep(.06,.3,diff)*(1.-smoothstep(.4,1.7,diff));
 c+=texture2D(pic,p+d*blur*1.7).rgb;
 b+=texture2D(glare,u+vec2(sin(a)*.004,cos(a)*.031)).rgb;
 }
 c=c/11.*(1.-occ*.045)+b*.022;
 float v=length((u-.5)*vec2(1.05,1.));
 c+=vec3(.17,.032,.008)*smoothstep(24.,46.,dist);
 c*=1.-.72*smoothstep(.35,.77,v);
 c.r+=hurt*v*v;
 gl_FragColor=vec4(pow(aces(c*1.15),vec3(.4545)),1.);
 }`);
  return {
    uni,
    hdr,
    resize(w, h) {
      rt.setSize(w, h);
      bright.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      uni.pixel.value.set(1 / w, 1 / h);
      r.setSize(w, h, false);
    },
    draw() {
      r.setRenderTarget(rt);
      r.render(scene, cam);
      r.setRenderTarget(bright);
      r.render(cut, ortho);
      r.setRenderTarget(null);
      r.render(finish, ortho);
    },
  };
}
