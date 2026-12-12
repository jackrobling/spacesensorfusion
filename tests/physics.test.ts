import test from 'node:test'
import assert from 'node:assert/strict'
import * as f from '../src/sim/physics.ts'
import {physical as p} from '../src/sim/data.ts'

function near(v:number,expected:number,tolerance:number){
  assert.ok(Math.abs(v-expected)<tolerance, v+' ≠ '+expected)
}
test('ideal jet, mass-dependent acceleration and coast',()=>{
  near(f.exhaust(20000),196133,.1)
  const sprint=f.drive('Sprint',p.mass)
  near(sprint.force,3.74e6,2000)
  near(sprint.gravity,.189,.001)
  near(sprint.flow,317.5,.3)
  near((p.mass-p.dry)/sprint.flow/60,24.55,.01)
  near(f.drive('Sprint',2400000).gravity,.159,.001)
  near(f.drive('Combat',p.mass).gravity,.023,.001)
  near(f.drive('Cruise',p.mass).gravity,.011,.001)
  assert.equal(f.drive('EMCON',p.mass).flow,0)
  near(f.deltaV(20000,2400000,1550000)/1000,85.8,.1)
})
test('light travel and ideal sail displacement',()=>{
  near(f.lag(300000),1,.001)
  near(f.sailDrift(.025,1000),181.6,.05)
})
test('thermal assumptions and cooling',()=>{
  near(f.twoFaceFlux(1500,.9),516712.87,.01)
  near(f.pumpMW(p.lift,p.cold,p.hot,p.efficiency),30,.01)
  near(f.storeMJ(p.jacket,p.frozen,p.warming),p.sink,100)
  near(f.drive('Combat',p.mass).cooling,36.3,.1)
  near(f.drive('Sprint',p.mass).cooling,1260,3)
})
