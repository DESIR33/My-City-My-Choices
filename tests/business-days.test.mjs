import assert from 'node:assert/strict';
import {freshBusinessStory,restoreBusinessStory,recordBusinessDay} from '../assets/business-days.js';
let story=freshBusinessStory();
for(let day=1;day<=25;day++)story=recordBusinessDay(story,{day,choice:'Maple Cafe',openingCost:20000,revenue:day===25?15000:30000,profit:day===25?-5000:10000,customers:30});
assert.equal(story.history.length,20);assert.equal(story.history[0].day,6);assert.equal(recordBusinessDay(story,{day:25}).history.length,20,'No duplicate results');
// Saves from before shops could be owned keep their history and lose the market stall's plans.
const restored=restoreBusinessStory({...story,version:1,equipmentRepaired:true,nextChoice:{day:26,option:1},jobStamp:'after-25'});
assert.equal(restored.history.length,20);assert.equal(restored.history.at(-1).profit,-5000,'A loss stays a loss');assert.equal(restored.jobStamp,'after-25');assert.equal('nextChoice' in restored,false);
assert.deepEqual(restoreBusinessStory(null),freshBusinessStory());assert.equal(restoreBusinessStory({history:[{day:0},{day:3,openingCost:'x'},null]}).history.length,0);
console.log('Business days passed: history length, no duplicates, losses and save migration.');
