async function meshes(data){
  const bytes=new Uint8Array(await unpack(data).arrayBuffer()),view=new DataView(bytes.buffer);
  if(view.getUint32(0,true)!==0x0031504d||bytes[4]!==1)throw Error('Unsupported mesh codec');
  let offset=5;
  function u32(){const n=view.getUint32(offset,true);offset+=4;return n}
  function delta(n,signed=false){
    const a=new (signed?Int16Array:Uint16Array)(n),lo=offset,hi=offset+n;let previous=0;
    offset+=2*n;
    for(let i=0;i<n;i++){previous=(previous+bytes[lo+i]+256*bytes[hi+i])&65535;a[i]=previous}
    return a;
  }
  return Array.from({length:60},()=>{
    const n=u32(),m=u32(),g=new T.BufferGeometry(),position=new Float32Array(3*n);
    for(let axis=0;axis<3;axis++){const a=delta(n,true);for(let i=0;i<n;i++)position[3*i+axis]=a[i]/9000}
    const normal=new Int8Array(3*n);for(let axis=0;axis<3;axis++)for(let i=0;i<n;i++)normal[3*i+axis]=bytes[offset++];
    const color=new Float32Array(3*n),count=view.getUint16(offset,true);offset+=2;
    const table=offset;offset+=3*count;const lo=offset,hi=offset+n;offset+=n*(count>256?2:1);
    for(let i=0;i<n;i++){const at=table+3*(bytes[lo+i]+(count>256?256*bytes[hi+i]:0));for(let axis=0;axis<3;axis++)color[3*i+axis]=(bytes[at+axis]/255)**2}
    g.setAttribute('position',new T.BufferAttribute(position,3));
    g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    g.setAttribute('color',new T.BufferAttribute(color,3));
    g.setIndex(new T.BufferAttribute(delta(m),1));return g;
  });
}
