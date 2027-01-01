// biz.price generator: what is left on each sale, and what a price change does. Amounts are real shop prices.
import {createRng} from '../rng.js';
import {numberQuestion,choiceQuestion,levelOf} from '../question.js';
import {t} from '../content.en.js';
import {money} from '../format.js';
export function bizPrice(level,seed){
  const L=levelOf(level),rng=createRng('biz.price:'+L+':'+seed),skill='biz.price',item=rng.pick(['muffin','sandwich','hot chocolate','fruit bowl']),h1=t('biz.price.h1');
  if(L===1){
    const cost=100*rng.int(2,6),price=cost+100*rng.pick([-1,1,2,3]),keeps=price>cost;
    return choiceQuestion({skill,level:L,prompt:t('biz.price.p1',{item,cost:money(cost),price:money(price)}),correct:t(keeps?'biz.price.earn':'biz.price.lose'),choices:[t('biz.price.earn'),t('biz.price.lose')],hints:[h1,t('biz.price.h2.big',{big:money(Math.max(cost,price)),small:money(Math.min(cost,price))})]});
  }
  if(L===2){
    const cost=50*rng.int(2,8),price=cost+50*rng.int(1,8),n=rng.int(2,5),keep=price-cost;
    return numberQuestion({skill,level:L,prompt:t('biz.price.p2',{item,cost:money(cost),price:money(price),n}),answer:keep*n,format:'money',distractors:[price*n,keep,keep*n+100,cost*n],hints:[h1,t('biz.price.h2',{price:money(price),cost:money(cost),keep:money(keep)})]});
  }
  if(L===3||L===5){
    // Two prices for one thing: fewer buyers who each leave more, or more buyers who each leave less.
    const cost=50*rng.int(2,6),low=cost+50*rng.int(1,3),high=low+50*rng.int(1,4),many=rng.int(20,40),few0=rng.int(8,many-4),few=(low-cost)*many===(high-cost)*few0&&L===5?few0-1:few0,rent=L===5?1000*rng.int(1,3):0,a=(low-cost)*many,b=(high-cost)*few;
    if(L===5){const best=Math.max(a,b)-rent;return numberQuestion({skill,level:L,prompt:t('biz.price.p5',{item,cost:money(cost),low:money(low),many,high:money(high),few,rent:money(rent)}),answer:Math.abs(a-b),format:'money',distractors:[Math.abs(low*many-high*few),Math.abs(best),Math.abs(a-b)+500,high-low],hints:[h1,t('biz.price.h2.two',{a:money(a),b:money(b)})]});}
    return choiceQuestion({skill,level:L,prompt:t('biz.price.p3',{item,cost:money(cost),low:money(low),many,high:money(high),few}),correct:a>b?money(low):b>a?money(high):t('biz.price.same'),choices:[money(low),money(high),t('biz.price.same')],hints:[h1,t('biz.price.h2.two',{a:money(a),b:money(b)})]});
  }
  const cost=50*rng.int(2,6),keep=50*rng.int(2,8),rent=500*rng.int(8,20),answer=Math.ceil(rent/keep);
  return numberQuestion({skill,level:L,prompt:t('biz.price.p4',{item,cost:money(cost),price:money(cost+keep),rent:money(rent)}),answer,format:'count',distractors:[Math.ceil(rent/(cost+keep)),answer+5,answer+10,Math.ceil(rent/cost)],hints:[h1,t('biz.price.h2.rent',{keep:money(keep),rent:money(rent)})]});
}
