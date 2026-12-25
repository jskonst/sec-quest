import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canvasPoint, worldPoint } from '../src/core/projection.ts';

test('мобильный тап: CSS-пиксели, нецелое масштабирование и смещение canvas',()=>{
  const rect={left:0,top:0,width:390,height:844},size={width:480,height:1039};
  const camera={x:344,y:98.5},world={x:16*32+16,y:9*32+16};
  const client={x:(world.x-camera.x)*2*rect.width/size.width,y:(world.y-camera.y)*2*rect.height/size.height};
  const tap=worldPoint(canvasPoint(client,rect,size),camera,2);
  assert(Math.abs(tap.x-world.x)<1e-8);
  assert(Math.abs(tap.y-world.y)<1e-8);
  assert.deepEqual(canvasPoint({x:44,y:220},{left:20,top:100,width:240,height:480},{width:480,height:960}),{x:48,y:240});
});
test('снимок мировой точки не смещается вслед за камерой или изменением размера окна',()=>{
  const camera={x:408,y:102};
  const start=worldPoint(canvasPoint({x:130,y:246},{left:0,top:0,width:390,height:844},{width:480,height:1039}),camera,2);
  const original={...start};
  camera.x=394.5;camera.y=166;
  const later=worldPoint(canvasPoint({x:130,y:246},{left:0,top:0,width:390,height:778},{width:480,height:958}),camera,2);
  assert.deepEqual(start,original);
  assert.notDeepEqual(later,start);
});
