import * as T from 'three';

// The oriented source bitmap stays attached for WebGL context restoration.
// Allocate all levels once and upload strips while the old panorama is still visible.
export async function prepareSky(renderer,map,idle){
  const source=map?.image;
  if(typeof ImageBitmap==='undefined'||!(source instanceof ImageBitmap)||source.width!==8192||map.flipY)return;
  const generate=map.generateMipmaps;
  try{
    await idle();
    map.source.dataReady=false;
    renderer.initTexture(map);
    map.source.dataReady=true;
    const step=256;
    for(let y=0;y<source.height;y+=step){
      await idle();
      const rows=Math.min(step,source.height-y);
      const tile=await createImageBitmap(source,0,y,source.width,rows,{colorSpaceConversion:'none'});
      try{
        await idle();
        map.generateMipmaps=generate && y+rows===source.height;
        renderer.copyTextureToTexture(new T.Texture(tile),map,null,new T.Vector2(0,y));
      }finally{tile.close()}
    }
  }catch(e){
    console.warn('Using normal panorama upload',e);
    map.needsUpdate=true;
  }finally{
    map.source.dataReady=true;
    map.generateMipmaps=generate;
  }
}
