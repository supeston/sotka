function metalLinks(canvas, links) {
  const gl = canvas.getContext('webgl', {alpha:true, antialias:true, powerPreference:'low-power'});
  if (!gl) return null;
  let dirty = true;

  const program = gl.createProgram();
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  compile(gl.VERTEX_SHADER, `
    attribute vec3 vertex, normal;
    uniform vec3 angles;
    uniform vec2 origin, size;
    varying vec3 vN, vP;
    void main() {
      vec3 c=cos(angles), s=sin(angles);
      mat3 pitch=mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x);
      mat3 yaw=mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y);
      mat3 roll=mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.);
      mat3 rotation=roll*pitch*yaw;
      vN=rotation*normal;
      vP=rotation*vertex;
      float w=1.-vP.z*.28;
      gl_Position=vec4(origin*w+vP.xy*size,-vP.z,w);
    }`);
  compile(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec3 vN, vP;
    float strip(float x, float pos, float blur) {
      return 1.-smoothstep(.0,blur,abs(x-pos));
    }
    void main() {
      vec3 n=normalize(vN);
      vec3 ray=reflect(normalize(vP-vec3(0.,0.,3.6)),n);
      float t=vP.y+.37*vP.x+.045*sin(vP.x*5.+vP.y*2.)+.18*ray.y-.10*ray.x;
      float metal=.14+.74*smoothstep(-.19,.37,t);
      metal-=.45*smoothstep(.24,.56,t);
      metal+=.4*strip(t,.19,.134)+.54*strip(t,-.34,.10)+.15*strip(t,-.23,.03);
      metal-=.10*strip(t,-.06,.14);
      float edge=.085+.45*max(0.,n.y)+.14*abs(n.x);
      edge+=.83*strip(ray.y+.32*ray.x+.36*vP.y,.35,.24);
      edge+=.60*strip(ray.x-.5*ray.y+.50*vP.x,.27,.23);
      edge+=.39*strip(vP.y+.26*vP.x,-.30,.14);
      float shade=mix(edge,metal,smoothstep(.58,.87,n.z));
      shade+=.24*strip(n.z,.62,.19)-.42*strip(n.z,.04,.17);
      gl_FragColor=vec4(vec3(clamp(shade,.035,.925)),1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const position = gl.getAttribLocation(program, 'vertex');
  const normal = gl.getAttribLocation(program, 'normal');
  const origin = gl.getUniformLocation(program, 'origin');
  const size = gl.getUniformLocation(program, 'size');
  const angles = gl.getUniformLocation(program, 'angles');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(normal);

  const bytes = Uint8Array.from(atob(meshData), c => c.charCodeAt(0));
  const words = new Uint16Array(bytes.buffer);
  function buffer(type, start, end) {
    const id = gl.createBuffer();
    gl.bindBuffer(type, id);
    gl.bufferData(type, words.subarray(start, end), gl.STATIC_DRAW);
    return id;
  }
  const offsets = [[.115,-.245,.015],[.14,-.35,.087],[.16,-.37,-.268],[.2,-.32,-.025]];
  let offset = 0;
  const models = links.map((link,i) => {
    const length = words[offset++];
    const count = words[offset++];
    const vertices = buffer(gl.ARRAY_BUFFER,offset,offset+length);
    offset += length;
    const indices = buffer(gl.ELEMENT_ARRAY_BUFFER,offset,offset+count);
    offset += count;
    const state = {vertices,indices,count,hover:0,turn:0,active:false};
    function enter() {
      dirty = true;
      if (!state.active && !reduce.matches) state.turn = -Math.PI*2;
      state.active = true;
    }
    function leave() {state.active=false; dirty=true}
    link.addEventListener('pointerenter', enter);
    link.addEventListener('pointerleave', leave);
    link.addEventListener('focus', enter);
    link.addEventListener('blur', leave);
    return state;
  });

  let width, height, iconSize;
  const resize = () => {
    dirty = true;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    iconSize = links[0].querySelector('.model').getBoundingClientRect().width;
    const density = Math.min(3, Math.max(1.65, devicePixelRatio));
    canvas.width = Math.round(width*density);
    canvas.height = Math.round(height*density);
    gl.viewport(0,0,canvas.width,canvas.height);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    canvas.parentNode.classList.remove('live');
    observer.disconnect();
  }, {once:true});
  return (time,dt,elapsed) => {
    if (elapsed<0 || !width || !height || gl.isContextLost() || (!dirty && (!playing || reduce.matches))) return;
    dirty = elapsed<1.65;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    models.forEach((item,i)=>{
      const arrive = clamp((elapsed-.74-i*.09)/.62);
      if (!arrive) return;
      const lift = 1-(1-arrive)**3;
      const [a,b,c] = offsets[i];
      item.hover += (Number(item.active)-item.hover)*(1-Math.exp(-dt*10));
      item.turn = Math.min(0,item.turn+dt*4.7);
      if (item.turn || Math.abs(Number(item.active)-item.hover)>.001) dirty=true;
      const hover = reduce.matches ? 0 : item.hover;
      const phase = time*1.3+i*1.27;
      const k = reduce.matches ? 0 : 1;
      const rotation = k*(item.turn-Math.sin(item.turn)*.62)-(1-lift)*1.76;
      gl.uniform3f(angles,a+.12*Math.sin(phase)*k,b+.18*Math.cos(.84*phase)*k+rotation,c+.046*Math.sin(phase*.9)*k);
      const diameter = iconSize*2*(1+hover*.1)*lift;
      gl.uniform2f(origin, i*.5-.75, .05*Math.sin(phase*1.22)*k+hover*.12-(1-lift)*.75+.125*Math.sin(Math.PI*arrive));
      gl.uniform2f(size,diameter/width,diameter/height);
      gl.bindBuffer(gl.ARRAY_BUFFER,item.vertices);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,item.indices);
      gl.vertexAttribPointer(position,3,gl.SHORT,true,12,0);
      gl.vertexAttribPointer(normal,3,gl.SHORT,true,12,6);
      gl.drawElements(gl.TRIANGLES,item.count,gl.UNSIGNED_SHORT,0);
    });
    canvas.parentNode.classList.add('live');
  };
}
