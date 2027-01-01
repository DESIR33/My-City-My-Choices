// science.test generator: comparing measurements, fair tests and what a result shows.
import {createRng} from '../rng.js';
import {numberQuestion,choiceQuestion,levelOf} from '../question.js';
import {t} from '../content.en.js';
export function scienceTest(level,seed){
  const L=levelOf(level),rng=createRng('science.test:'+L+':'+seed),skill='science.test',plant=rng.pick(['bean','tomato','sunflower','pepper','pumpkin','basil','radish','pea']);
  if(L===1||L===2){
    const b=rng.int(4,18),gap=rng.int(2,9),tallA=rng.int(0,1)===1,A=tallA?b+gap:b,B=tallA?b:b+gap;
    if(L===1)return choiceQuestion({skill,level:L,prompt:t('science.test.p1',{a:A,b:B}),correct:t(tallA?'science.test.sun':'science.test.shade'),choices:[t('science.test.sun'),t('science.test.shade'),t('science.test.none')],hints:[t('science.test.h1'),t('science.test.h2',{big:Math.max(A,B),small:Math.min(A,B)})]});
    return numberQuestion({skill,level:L,prompt:t('science.test.p2',{a:A,b:B}),answer:gap,format:'count',distractors:[A+B,gap+1,gap+2,Math.max(A,B)],hints:[t('science.test.h1'),t('science.test.h2.gap',{big:Math.max(A,B),small:Math.min(A,B)})]});
  }
  if(L===3){
    const k=rng.int(0,2),what=['science.test.water','science.test.light','science.test.soil'].map(x=>t(x)),same=what.filter((_,i)=>i!==k).join(t('and'));
    return choiceQuestion({skill,level:L,prompt:t('science.test.p3',{what:what[k],plant}),correct:t('science.test.only',{what:what[k]}),choices:[t('science.test.only',{what:what[k]}),t('science.test.only',{what:same}),t('science.test.everything')],hints:[t('science.test.h1.fair'),t('science.test.h2.fair',{what:what[k]})]});
  }
  if(L===4)return choiceQuestion({skill,level:L,prompt:t('science.test.p4',{plant,a:rng.int(18,30),b:rng.int(6,15)}),correct:t('science.test.cannot'),choices:[t('science.test.cannot'),t('science.test.itwater'),t('science.test.itlight')],hints:[t('science.test.h1.two'),t('science.test.h2.two')]});
  const n=rng.int(3,6),day=rng.int(2,7),start=rng.int(2,9);
  return numberQuestion({skill,level:L,prompt:t('science.test.p5',{start,end:start+n*day,n}),answer:day,format:'count',distractors:[n*day,day+1,day+2,start+day],hints:[t('science.test.h1.rate'),t('science.test.h2.rate',{all:n*day,n})]});
}
