// The last business days, for the story journal and the evening review. What happens on a day is in shop-business.js.
export function freshBusinessStory(){return {version:2,history:[],jobStamp:null};}
export function restoreBusinessStory(saved){
 const story=freshBusinessStory();if(!saved||typeof saved!=='object')return story;story.jobStamp=typeof saved.jobStamp==='string'?saved.jobStamp:null;
 story.history=Array.isArray(saved.history)?saved.history.filter(h=>h&&Number.isSafeInteger(h.day)&&h.day>0&&['openingCost','revenue','profit','customers'].every(k=>Number.isSafeInteger(h[k]))).slice(-20).map(h=>({...h})):[];return story;
}
export function recordBusinessDay(story,entry){if(story.history.some(h=>h.day===entry.day))return story;return {...story,history:[...story.history,{...entry}].slice(-20)};}
