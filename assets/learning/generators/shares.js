// shares.value generator: what shares are worth, what was gained or lost, and why people spread their money.
import {createRng} from '../rng.js';
import {numberQuestion,choiceQuestion,levelOf} from '../question.js';
import {t} from '../content.en.js';
import {money} from '../format.js';
export function sharesValue(level,seed){
  const L=levelOf(level),rng=createRng('shares.value:'+L+':'+seed),skill='shares.value',name=rng.pick(['bike shop','toy maker','ferry line','bakery chain']);
  if(L===1){const n=rng.int(2,6),p=100*rng.int(2,9),a=n*p;return numberQuestion({skill,level:L,prompt:t('shares.value.p1',{n,name,price:money(p)}),answer:a,format:'money',distractors:[a+p,a-p,p,a+100],hints:[t('shares.value.h1'),t('shares.value.h2',{n,price:money(p)})]});}
  if(L===2||L===3){
    const n=L===2?rng.int(2,5):rng.int(4,12),was=100*rng.int(5,20),step=L===2?100*rng.int(1,4):25*rng.int(2,15),up=rng.int(0,1)===1,now=up?was+step:was-step,a=n*step;
    return numberQuestion({skill,level:L,prompt:t(up?'shares.value.up':'shares.value.down',{n,name,was:money(was),now:money(now)}),answer:a,format:'money',distractors:[step,n*now,a+step,a+100],hints:[t('shares.value.h1.step'),t('shares.value.h2.step',{step:money(step),n})]});
  }
  if(L===4){
    const part=1000*rng.int(2,8),lost=part/2;
    return choiceQuestion({skill,level:L,prompt:t('shares.value.p4',{all:money(part*4),part:money(part)}),correct:t('shares.value.spread'),choices:[t('shares.value.spread'),t('shares.value.one'),t('shares.value.same')],hints:[t('shares.value.h1.spread'),t('shares.value.h2.spread',{lost:money(lost),more:money(part*2)})]});
  }
  const start=2000*rng.int(2,10),pct=rng.pick([10,20,25,50]),fell=start*(100-pct)/100;
  return numberQuestion({skill,level:L,prompt:t('shares.value.p5',{start:money(start),pct}),answer:fell,format:'money',distractors:[start*pct/100,start,start-pct*100,fell+500],hints:[t('shares.value.h1.pct',{pct}),t('shares.value.h2.pct',{off:money(start*pct/100)})]});
}
