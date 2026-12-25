import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TouchTap } from '../src/core/touchTap.ts';

test('касание подтверждается только коротким отпусканием; дрожание пальца допустимо',()=>{
  const t=new TouchTap();
  t.begin(1,100,100);
  t.move(1,105,104);
  assert(t.end(1,106,104));
  assert.equal(t.end(1,106,104),false);
});
test('сдвиг, возвращение пальца и отменённое касание не считаются тапом',()=>{
  const t=new TouchTap();
  t.begin(1,100,100);
  t.move(1,115,100);
  t.move(1,100,100);
  assert.equal(t.end(1,100,100),false);
  t.begin(2,100,100);t.cancel(2);
  assert.equal(t.end(2,100,100),false);
  t.begin(3,100,100);
  assert.equal(t.end(3,112,100),false);
});
test('щипок отменяет оба указателя; следующий одиночный тап снова работает',()=>{
  const t=new TouchTap();
  t.begin(1,10,10);t.begin(2,40,40);
  assert.equal(t.end(1,10,10),false);
  assert.equal(t.end(2,40,40),false);
  t.begin(3,20,20);assert(t.end(3,20,20));
  t.begin(4,20,20);t.reset();assert.equal(t.end(4,20,20),false);
});
