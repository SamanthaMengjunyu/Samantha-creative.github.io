// Brush centre lines in the native 2172 × 724 painting, in writing order.
// Each polyline follows one uninterrupted movement, including hooked ends.
const hands=[
  [ // 小
    [157,234,193,251,188,304,184,446,177,472,150,445,108,405],
    [74,351,52,413,44,445,80,417,145,350],
    [241,339,278,352,305,383,301,407,252,399]
  ],
  [ // 拙
    [348,323,356,342,418,300,461,278],
    [404,218,430,222,414,303,404,419,410,510,368,462],
    [345,472,348,445,449,337],
    [482,312,468,392,548,342,587,327],
    [578,286,591,302,580,345,552,376],
    [510,235,539,246,522,390,520,458],
    [486,409,457,483,518,451,583,416],
    [574,381,597,416,596,458,545,501]
  ],
  [ // 亭
    [734,165,774,179,796,203,728,220],
    [657,253,674,269,752,232,838,209,873,217],
    [730,267,736,311,747,352],
    [736,287,803,252,769,306],
    [747,321,801,296],
    [674,344,653,396,658,421],
    [662,397,751,346,875,312,891,332,818,361],
    [716,389,728,409,800,370,831,379],
    [771,399,785,414,785,490,768,523,684,537,603,562]
  ],
  [ // 一
    [1011,342,997,377,1021,394,1105,353,1196,334,1235,352,1148,377]
  ],
  [ // 隅
    [1264,257,1283,279,1349,225,1320,307,1345,321,1340,362,1328,380,1305,345],
    [1285,307,1294,337,1288,481,1296,527],
    [1382,251,1396,276,1402,358],
    [1409,266,1487,224,1502,239,1485,280,1464,337],
    [1400,305,1455,282],
    [1402,349,1465,322],
    [1370,370,1361,418,1376,474],
    [1360,421,1431,371,1517,354,1532,381,1500,486,1435,450],
    [1431,258,1441,275,1422,402,1410,443,1463,397],
    [1456,384,1473,405,1471,431]
  ],
  [ // 观
    [1586,303,1605,320,1654,287,1633,349,1571,440],
    [1577,362,1602,356,1641,389,1654,423],
    [1691,264,1699,296,1690,380,1702,397],
    [1711,273,1770,231,1789,243,1774,295,1767,383,1741,350],
    [1720,308,1733,305,1720,377,1681,449,1648,481,1593,503],
    [1739,389,1738,448,1749,470,1803,471,1853,459,1838,322]
  ],
  [ // 荷
    [1903,270,1908,295,1990,255,2066,238,2121,250],
    [1967,197,1978,228,1983,304],
    [2043,172,2071,190,2051,236,2007,306],
    [1956,317,1970,328,1932,388,1883,432],
    [1941,390,1936,475,1944,501],
    [1995,335,2012,343,2071,318,2123,305,2142,317],
    [1993,375,1992,416,2000,450],
    [1994,404,2041,373,2049,381,2025,423],
    [2014,434,2048,411],
    [2065,336,2080,355,2085,496,2072,524,2018,544,1954,576]
  ]
];

// Pack opacity and time of arrival into one lookup. Every fleck of original
// pigment belongs to the nearest brush path, with earlier strokes owning joins.
export async function inscription(){
  const response=await fetch(new URL('./assets/xiaozhuoting.png',import.meta.url),{priority:'high'});
  if(!response.ok)throw new Error('Missing inscription');
  const bitmap=await createImageBitmap(await response.blob());
  const w=2172,h=490,top=118;
  const paper=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
  paper.width=w;paper.height=h;
  const ctx=paper.getContext('2d');
  ctx.drawImage(bitmap,0,-top);
  bitmap.close();
  const pixels=ctx.getImageData(0,0,w,h).data;
  const nearest=new Float32Array(w*h).fill(Infinity),time=new Float32Array(w*h);
  const stops=[];
  let clock=0;
  for(const glyph of hands){
    for(const stroke of glyph){
      for(let i=2;i<stroke.length;i+=2){
        const x=stroke[i-2],y=stroke[i-1]-top,X=stroke[i],Y=stroke[i+1]-top;
        const dx=X-x,dy=Y-y,sq=dx*dx+dy*dy;
        const duration=Math.sqrt(sq);
        const x0=Math.max(0,Math.min(x,X)-78),x1=Math.min(w,Math.max(x,X)+78);
        const y0=Math.max(0,Math.min(y,Y)-78),y1=Math.min(h,Math.max(y,Y)+78);
        for(let b=y0;b<y1;b++)for(let a=x0;a<x1;a++){
          const k=b*w+a;
          if(pixels[k*4+3]===0)continue;
          const t=Math.max(0,Math.min(1,((a-x)*dx+(b-y)*dy)/sq));
          const dist=(a-x-t*dx)**2+(b-y-t*dy)**2;
          if(dist>nearest[k]||nearest[k]<75)continue;
          nearest[k]=dist;
          time[k]=clock+t*duration+.65*Math.sqrt(dist);
        }
        clock+=duration;
      }
      clock+=29;
    }
    clock+=114;
    stops.push(clock);
  }
  const data=new Uint8Array(4*w*h);
  for(let k=0;k<time.length;k++){
    if(!pixels[4*k+3])continue;
    const t=Math.round(65535*Math.min(1,Number.isFinite(nearest[k])?time[k]/clock:(k%w)/w));
    data[4*k]=t>>8;data[4*k+1]=t&255;
    data[4*k+2]=pixels[4*k+3];data[4*k+3]=255;
  }
  return {data,w,h,stops:stops.map(t=>t/clock)};
}
