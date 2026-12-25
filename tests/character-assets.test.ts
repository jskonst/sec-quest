import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { ASSETS } from '../src/assets/manifest.ts';

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const da = Math.abs(p-a), db = Math.abs(p-b), dc = Math.abs(p-c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}

/** Read the explicit, noninterlaced RGBA8 format used by the character art.
 * No graphics dependencies needed in CI; PNG scanline filters are decoded so
 * that we can validate transparency and each individual animation frame. */
function readPng(file: string) {
  const png = readFileSync(new URL('../public/assets/' + file, import.meta.url));
  assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a', file);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  assert.equal(png[24], 8, file + ' bit depth');
  assert.equal(png[25], 6, file + ' RGBA');
  assert.equal(png[28], 0, file + ' not interlaced');
  const chunks: Buffer[] = [];
  for (let at=8; at<png.length;) {
    const n=png.readUInt32BE(at);
    const type=png.subarray(at+4,at+8).toString('ascii');
    if(type==='IDAT') chunks.push(png.subarray(at+8,at+8+n));
    at+=n+12;
  }
  const bytes=inflateSync(Buffer.concat(chunks));
  const stride=w*4;
  assert.equal(bytes.length,h*(stride+1),file);
  const pixels=Buffer.alloc(h*stride);
  for(let y=0;y<h;y++) {
    const filter=bytes[y*(stride+1)];
    assert(filter<=4,file + ' PNG filter');
    for(let x=0;x<stride;x++){
      const i=y*stride+x;
      const a=x>=4?pixels[i-4]:0, b=y>0?pixels[i-stride]:0, c=x>=4&&y>0?pixels[i-stride-4]:0;
      const predictor=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);
      pixels[i]=(bytes[y*(stride+1)+x+1]+predictor)&255;
    }
  }
  return { w,h,pixels };
}

const sprites=ASSETS.filter(a=>a.key==='hero'||a.key.startsWith('npc_'));
const portraits=ASSETS.filter(a=>a.key.startsWith('portrait_'));

test('графика: 17 обычных и 1 сценический портрет 64×64, RGBA, читаемые непрозрачные бюсты',()=>{
  assert.equal(portraits.length,18);
  for(const a of portraits){
    const {w,h,pixels}=readPng(a.file);
    assert.deepEqual([w,h],[a.width,a.height],a.file);
    assert(pixels.some((p,i)=>i%4===3&&p===255),a.file+' пустой портрет');
    assert(pixels.some((p,i)=>i%4===3&&p===0),a.file+' нет прозрачных углов');
    const colours=new Set<number>();
    for(let i=0;i<pixels.length;i+=4) if(pixels[i+3]===255) colours.add(pixels.readUInt32BE(i));
    assert(colours.size>=16,a.file+' слишком мало цветов');
  }
});

test('графика: 15 RGBA-листов персонажей, 4 направления × 3 отдельных кадра, без захода в соседнюю клетку',()=>{
  assert.equal(sprites.length,15);
  for(const a of sprites){
    const {w,h,pixels}=readPng(a.file);
    assert.deepEqual([w,h],[96,128],a.file);
    for(let row=0;row<4;row++){
      const frames=new Set<string>();
      for(let col=0;col<3;col++){
        const frame=Buffer.alloc(32*32*4);
        let opaque=0, clear=0;
        for(let y=0;y<32;y++){
          const start=((row*32+y)*w+col*32)*4;
          pixels.copy(frame,y*128,start,start+128);
          for(let x=0;x<32;x++){
            const alpha=frame[(y*32+x)*4+3];
            assert([0,80,255].includes(alpha),a.file+' полупрозрачное сглаживание');
            if(alpha===255) opaque++;
            if(alpha===0) clear++;
            if(x===0||x===31||y===31) assert.equal(alpha,0,a.file+' край кадра');
          }
        }
        assert(opaque>100 && clear>100,a.file+' неверный силуэт');
        frames.add(frame.toString('base64'));
      }
      assert.equal(frames.size,3,a.file+' направление '+row+' повторяет позу');
    }
  }
});
